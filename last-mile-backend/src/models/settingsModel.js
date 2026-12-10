import pool from '../config/db.js';

const SETTINGS_COLUMNS = `
  id, name, email, phone, role, avatar, created_at, last_login_at, previous_login_at, terms_accepted_at, terms_version, deleted_at,
  notification_prefs, ui_language,
  shop_slug, shop_name, shop_description, pickup_address, default_city, shop_status, is_verified`;

const SettingsModel = {
  async findById(userId) {
    const [rows] = await pool.query(`SELECT ${SETTINGS_COLUMNS} FROM users WHERE id = ?`, [userId]);
    return rows[0] || null;
  },

  async findPasswordHash(userId) {
    const [rows] = await pool.query('SELECT password FROM users WHERE id = ?', [userId]);
    return rows[0]?.password || null;
  },

  async isEmailTaken(email, exceptUserId) {
    const [rows] = await pool.query('SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1', [email, exceptUserId]);
    return rows.length > 0;
  },

  async isSlugTaken(slug, exceptUserId) {
    const [rows] = await pool.query('SELECT id FROM users WHERE shop_slug = ? AND id <> ? LIMIT 1', [slug, exceptUserId]);
    return rows.length > 0;
  },

  /** Profil + boutique dans une seule transaction (tout ou rien). */
  async updateProfile(userId, profile, shop) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.query('UPDATE users SET name = ?, email = ?, phone = ? WHERE id = ?', [profile.name, profile.email, profile.phone, userId]);
      if (shop) {
        await connection.query(
          `UPDATE users SET shop_name = ?, shop_slug = ?, shop_description = ?, pickup_address = ?, default_city = ?, shop_status = ?
          WHERE id = ? AND role = 'merchant'`,
          [shop.name, shop.slug, shop.description, shop.pickup_address, shop.default_city, shop.status, userId]
        );
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  /** Commandes qui empechent la suppression : livraisons en cours (livreur) ou commandes payees non terminees (marchand). */
  async countActiveOrders(userId, role) {
    const FINAL = "('delivered', 'failed', 'cancelled')";
    const [[row]] = await pool.query(
      role === 'driver'
        ? `SELECT COUNT(*) AS total FROM orders WHERE driver_id = ? AND status NOT IN ${FINAL}`
        : `SELECT COUNT(*) AS total FROM orders WHERE merchant_id = ? AND status NOT IN ${FINAL} AND (payment_status = 'paid' OR status <> 'pending')`,
      [userId]
    );
    return Number(row.total);
  },

  /**
   * Droit a l'oubli : le compte est desactive et ses donnees personnelles effacees ou remplacees.
   * Les commandes (et leurs lignes) sont conservees pour l'integrite comptable : elles restent
   * rattachees a un compte anonymise. Tout dans une transaction (tout ou rien).
   */
  async anonymizeAccount(userId, unusablePasswordHash) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      // Donnees annexes : position GPS du livreur, comptes de reseaux sociaux et historique de diffusion du marchand
      await connection.query('DELETE FROM driver_positions WHERE driver_id = ?', [userId]);
      await connection.query('DELETE FROM product_social_posts WHERE merchant_id = ?', [userId]);
      await connection.query('DELETE FROM merchant_social_channels WHERE merchant_id = ?', [userId]);
      // Catalogue retire de la vente (les produits restent references par les commandes passees)
      await connection.query('UPDATE products SET stock = 0 WHERE merchant_id = ?', [userId]);
      await connection.query(
        `UPDATE users SET
          name = 'Compte supprime',
          email = CONCAT('deleted-', id, '@anonymized.invalid'),
          phone = '',
          password = ?,
          avatar = NULL,
          shop_slug = NULL, shop_name = NULL, shop_description = NULL, pickup_address = NULL, default_city = NULL,
          shop_status = 'paused', is_verified = 0,
          notification_prefs = NULL, ui_language = NULL,
          last_login_at = NULL, previous_login_at = NULL,
          token_version = token_version + 1,
          deleted_at = NOW()
        WHERE id = ? AND deleted_at IS NULL`,
        [unusablePasswordHash, userId]
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async updatePassword(userId, hashedPassword) {
    await pool.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, userId]);
  },

  async updatePreferences(userId, notificationPrefs, language) {
    await pool.query('UPDATE users SET notification_prefs = ?, ui_language = ? WHERE id = ?', [JSON.stringify(notificationPrefs), language, userId]);
  }
};

export default SettingsModel;
