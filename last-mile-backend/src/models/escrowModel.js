// Registre du paiement sequestre (escrow).
//   hold    : paiement confirme -> fonds bloques (pending_balance du marchand)
//   release : remise validee par le code PIN -> fonds liberes (pending -> available)
//   refund  : livraison en echec ou commande annulee -> fonds bloques rendus a l'acheteur (sortie du pending)
// Toutes les fonctions *InTransaction s'executent dans la transaction de l'appelant, apres verrouillage
// de la commande (SELECT ... FOR UPDATE) : le statut de sequestre et les soldes restent coherents.
// L'index unique (order_id, type) de escrow_transactions empeche tout double mouvement.
import pool from '../config/db.js';

const toAmount = (value) => Math.round(Number(value || 0) * 100) / 100;

const lockWallet = async (connection, merchantId) => {
  await connection.query('INSERT IGNORE INTO merchant_wallets (merchant_id) VALUES (?)', [merchantId]);
  const [[wallet]] = await connection.query(
    'SELECT pending_balance, available_balance FROM merchant_wallets WHERE merchant_id = ? FOR UPDATE',
    [merchantId]
  );
  return { pending: toAmount(wallet.pending_balance), available: toAmount(wallet.available_balance) };
};

const writeMovement = async (connection, { order, type, pending, available, actorId, reason }) => {
  await connection.query(
    'UPDATE merchant_wallets SET pending_balance = ?, available_balance = ? WHERE merchant_id = ?',
    [pending, available, order.merchant_id]
  );
  await connection.query(
    `INSERT INTO escrow_transactions (order_id, merchant_id, type, amount, pending_balance_after, available_balance_after, actor_id, reason)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [order.id, order.merchant_id, type, toAmount(order.checkout_total), pending, available, actorId, reason]
  );
};

export const EscrowModel = {
  /** Paiement confirme : bloque le montant de la commande (escrow_status unpaid -> held_in_escrow). */
  async holdInTransaction(connection, orderId) {
    const [[order]] = await connection.query(
      'SELECT id, merchant_id, checkout_total, escrow_status FROM orders WHERE id = ? FOR UPDATE',
      [orderId]
    );
    if (!order || order.escrow_status !== 'unpaid' || !(toAmount(order.checkout_total) > 0)) return false;

    const wallet = await lockWallet(connection, order.merchant_id);
    const pending = toAmount(wallet.pending + toAmount(order.checkout_total));
    await connection.query("UPDATE orders SET escrow_status = 'held_in_escrow' WHERE id = ?", [order.id]);
    await writeMovement(connection, { order, type: 'hold', pending, available: wallet.available, actorId: null, reason: 'Paiement confirme' });
    return true;
  },

  /** Remise validee : libere les fonds bloques (held_in_escrow -> released_to_merchant). */
  async releaseInTransaction(connection, order, { actorId, reason }) {
    if (order.escrow_status !== 'held_in_escrow') return null;
    const amount = toAmount(order.checkout_total);
    const wallet = await lockWallet(connection, order.merchant_id);
    if (wallet.pending < amount) {
      throw Object.assign(new Error('Incoherence du sequestre : fonds bloques insuffisants.'), { statusCode: 500 });
    }
    const pending = toAmount(wallet.pending - amount);
    const available = toAmount(wallet.available + amount);
    await connection.query(
      "UPDATE orders SET escrow_status = 'released_to_merchant', escrow_released_at = NOW() WHERE id = ?",
      [order.id]
    );
    await writeMovement(connection, { order, type: 'release', pending, available, actorId, reason });
    return { amount, pending, available };
  },

  /** Echec ou annulation : les fonds bloques sortent du sequestre (held_in_escrow -> refunded). */
  async refundInTransaction(connection, order, { actorId, reason }) {
    if (order.escrow_status !== 'held_in_escrow') return null;
    const amount = toAmount(order.checkout_total);
    const wallet = await lockWallet(connection, order.merchant_id);
    const pending = toAmount(Math.max(0, wallet.pending - amount));
    await connection.query("UPDATE orders SET escrow_status = 'refunded' WHERE id = ?", [order.id]);
    await writeMovement(connection, { order, type: 'refund', pending, available: wallet.available, actorId, reason });
    return { amount, pending };
  },

  /** Remboursement dans sa propre transaction (changement de statut hors validation PIN). */
  async refundOrder(orderId, { actorId, reason }) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [[order]] = await connection.query(
        'SELECT id, merchant_id, checkout_total, escrow_status FROM orders WHERE id = ? FOR UPDATE',
        [orderId]
      );
      const result = order ? await this.refundInTransaction(connection, order, { actorId, reason }) : null;
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  /** Portefeuille du marchand (soldes a zero s'il n'a encore rien encaisse). */
  async getWallet(merchantId) {
    const [rows] = await pool.query(
      'SELECT pending_balance, available_balance, updated_at FROM merchant_wallets WHERE merchant_id = ?',
      [merchantId]
    );
    const wallet = rows[0];
    return {
      pending_balance: toAmount(wallet?.pending_balance),
      available_balance: toAmount(wallet?.available_balance),
      updated_at: wallet?.updated_at || null
    };
  },

  /** Historique des mouvements (le plus recent d'abord), avec le code de suivi de la commande. */
  async listTransactions(merchantId, limit = 20) {
    const [rows] = await pool.query(
      `SELECT t.id, t.order_id, o.tracking_code, t.type, t.amount, t.pending_balance_after, t.available_balance_after, t.reason, t.created_at
      FROM escrow_transactions t
      JOIN orders o ON o.id = t.order_id
      WHERE t.merchant_id = ?
      ORDER BY t.created_at DESC, t.id DESC
      LIMIT ?`,
      [merchantId, limit]
    );
    return rows.map((row) => ({
      ...row,
      amount: toAmount(row.amount),
      pending_balance_after: toAmount(row.pending_balance_after),
      available_balance_after: toAmount(row.available_balance_after)
    }));
  },

  /**
   * Recalcule les soldes d'un marchand a partir du journal (outils : jeu de demo, nettoyage des tests).
   * pending = blocages - liberations - remboursements ; available = liberations.
   */
  async recomputeWallet(merchantId, connection = pool) {
    await connection.query(
      `INSERT INTO merchant_wallets (merchant_id, pending_balance, available_balance)
      SELECT ?,
        COALESCE(SUM(CASE type WHEN 'hold' THEN amount ELSE -amount END), 0),
        COALESCE(SUM(CASE WHEN type = 'release' THEN amount ELSE 0 END), 0)
      FROM escrow_transactions WHERE merchant_id = ?
      ON DUPLICATE KEY UPDATE pending_balance = VALUES(pending_balance), available_balance = VALUES(available_balance)`,
      [merchantId, merchantId]
    );
  }
};
