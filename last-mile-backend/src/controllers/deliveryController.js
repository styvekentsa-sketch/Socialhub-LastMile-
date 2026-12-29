// Preuve de livraison par code PIN (POST /api/deliveries/:orderId/confirm-pin).
// Le livreur saisit, devant la porte, le code a 6 chiffres donne par le client. Code valide :
// commande livree + fonds du sequestre liberes vers le solde disponible du marchand, dans UNE transaction.
// 3 codes errones : saisie bloquee (seul un administrateur peut la debloquer).
import { timingSafeEqual } from 'node:crypto';
import pool from '../config/db.js';
import { getIO } from '../config/socket.js';
import { emitOrderEvent, ORDER_EVENTS } from '../events/orderEvents.js';
import { EscrowModel } from '../models/escrowModel.js';

export const MAX_PIN_ATTEMPTS = 3;
const FINAL_STATUSES = new Set(['delivered', 'failed', 'cancelled']);
const PIN_PATTERN = /^\d{6}$/;

const httpError = (message, statusCode, code, extra = {}) => Object.assign(new Error(message), { statusCode, code, extra });

const parseOrderId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

// Comparaison a temps constant (pas d'indice sur le nombre de chiffres corrects)
const pinMatches = (expected, submitted) => {
  const a = Buffer.from(String(expected));
  const b = Buffer.from(String(submitted));
  return a.length === b.length && timingSafeEqual(a, b);
};

const sendError = (res, error) => res.status(error.statusCode).json({ error: error.message, code: error.code, ...error.extra });

export const confirmDeliveryPin = async (req, res, next) => {
  const orderId = parseOrderId(req.params.orderId);
  const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : String(req.body?.pin ?? '');
  if (!orderId) return sendError(res, httpError('Identifiant de commande invalide.', 400, 'INVALID_ORDER'));
  if (!PIN_PATTERN.test(pin)) return sendError(res, httpError('Le code de remise comporte 6 chiffres.', 400, 'INVALID_PIN_FORMAT'));

  const connection = await pool.getConnection();
  let outcome = null;
  try {
    await connection.beginTransaction();
    const [[order]] = await connection.query(
      `SELECT id, merchant_id, driver_id, status, checkout_total, escrow_status, delivery_pin_code, pin_failed_attempts, pin_locked_at
      FROM orders WHERE id = ? FOR UPDATE`,
      [orderId]
    );

    if (!order) throw httpError('Commande introuvable.', 404, 'NOT_FOUND');
    if (Number(order.driver_id) !== Number(req.user.id)) throw httpError('Cette livraison ne vous est pas assignee.', 403, 'NOT_ASSIGNED');
    if (FINAL_STATUSES.has(order.status)) throw httpError('Cette commande est deja cloturee.', 409, 'ORDER_CLOSED');
    if (!order.delivery_pin_code) throw httpError('Cette commande n\'a pas de code de remise.', 409, 'NO_PIN');
    if (order.pin_locked_at) {
      throw httpError('Saisie bloquee apres 3 codes errones. Contactez l\'administrateur pour la debloquer.', 423, 'PIN_LOCKED', { attempts_remaining: 0 });
    }

    if (!pinMatches(order.delivery_pin_code, pin)) {
      const attempts = Number(order.pin_failed_attempts) + 1;
      const locked = attempts >= MAX_PIN_ATTEMPTS;
      await connection.query(
        'UPDATE orders SET pin_failed_attempts = ?, pin_locked_at = IF(?, NOW(), pin_locked_at) WHERE id = ?',
        [attempts, locked, order.id]
      );
      await connection.commit();
      const remaining = Math.max(0, MAX_PIN_ATTEMPTS - attempts);
      return sendError(res, httpError(
        locked
          ? 'Code de remise incorrect. 3 essais errones : la saisie est bloquee, contactez l\'administrateur.'
          : `Code de remise incorrect. Il vous reste ${remaining} essai${remaining > 1 ? 's' : ''}.`,
        400,
        locked ? 'PIN_LOCKED' : 'INVALID_PIN',
        { attempts_remaining: remaining }
      ));
    }

    // Code valide : livraison + liberation des fonds, atomiquement
    await connection.query("UPDATE orders SET status = 'delivered', pin_failed_attempts = 0 WHERE id = ?", [order.id]);
    await connection.query('INSERT INTO delivery_logs (order_id, status, changed_by) VALUES (?, ?, ?)', [order.id, 'delivered', req.user.id]);
    const release = await EscrowModel.releaseInTransaction(connection, order, { actorId: req.user.id, reason: 'Remise validee par code PIN' });
    await connection.commit();
    outcome = { order, release };
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    if (error.code && error.statusCode) return sendError(res, error);
    return next(error);
  } finally {
    connection.release();
  }

  // Notifications (apres validation de la transaction)
  const { order, release } = outcome;
  const payload = { order_id: order.id, driver_id: order.driver_id, merchant_id: order.merchant_id, status: 'delivered', message: `Commande ${order.id} remise au client (code PIN valide).` };
  getIO().to(`merchant_${order.merchant_id}`).to(`driver_${order.driver_id}`).to('admins').emit('order_status_updated', payload);
  emitOrderEvent(ORDER_EVENTS.ORDER_STATUS_CHANGED, { orderId: order.id, status: 'delivered' });
  if (release) {
    getIO().to(`merchant_${order.merchant_id}`).to('admins').emit('escrow_released', {
      order_id: order.id, amount: release.amount, pending_balance: release.pending, available_balance: release.available
    });
    emitOrderEvent(ORDER_EVENTS.ESCROW_RELEASED, { orderId: order.id, merchantId: order.merchant_id, amount: release.amount });
  }

  return res.status(200).json({
    message: release ? 'Remise validee : fonds liberes au marchand.' : 'Remise validee.',
    status: 'delivered',
    escrow_status: release ? 'released_to_merchant' : order.escrow_status,
    released_amount: release?.amount ?? 0
  });
};

// POST /api/deliveries/:orderId/unlock-pin (administrateur) : remet les tentatives a zero apres verification
export const unlockDeliveryPin = async (req, res, next) => {
  try {
    const orderId = parseOrderId(req.params.orderId);
    if (!orderId) return sendError(res, httpError('Identifiant de commande invalide.', 400, 'INVALID_ORDER'));
    const [result] = await pool.query(
      "UPDATE orders SET pin_failed_attempts = 0, pin_locked_at = NULL WHERE id = ? AND status NOT IN ('delivered', 'failed', 'cancelled')",
      [orderId]
    );
    if (result.affectedRows !== 1) return sendError(res, httpError('Commande introuvable ou cloturee.', 404, 'NOT_FOUND'));
    return res.status(200).json({ message: 'Saisie du code de remise debloquee.', attempts_remaining: MAX_PIN_ATTEMPTS });
  } catch (error) {
    return next(error);
  }
};
