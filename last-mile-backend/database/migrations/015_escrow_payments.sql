-- 015 : Paiement sequestre (escrow) + validation de la remise par code PIN.
-- (Numero 015 : 013 et 014 sont deja utilises par legal_consent et delivery_landmarks.)
--
-- Registre comptable du sequestre : les fonds payes par le client sont « bloques » (pending_balance du
-- marchand) jusqu'a la remise du colis validee par le code PIN, puis « liberes » (available_balance).
-- Ce registre trace ce que Last-Mile doit au marchand ; le reversement effectif (virement Mobile Money)
-- est une operation distincte, non couverte ici.
-- Rejouable sans erreur.

DROP PROCEDURE IF EXISTS lm_add_order_column;
CREATE PROCEDURE lm_add_order_column(IN column_name_in VARCHAR(64), IN definition_in VARCHAR(255))
BEGIN
  IF (SELECT COUNT(*) FROM information_schema.columns
      WHERE table_schema = DATABASE() AND table_name = 'orders' AND column_name = column_name_in) = 0 THEN
    SET @lm_sql = CONCAT('ALTER TABLE orders ADD COLUMN ', column_name_in, ' ', definition_in);
    PREPARE lm_statement FROM @lm_sql;
    EXECUTE lm_statement;
    DEALLOCATE PREPARE lm_statement;
  END IF;
END;

CALL lm_add_order_column('escrow_status', "ENUM('unpaid','held_in_escrow','released_to_merchant','refunded') NOT NULL DEFAULT 'unpaid' AFTER payment_status");
CALL lm_add_order_column('escrow_released_at', 'DATETIME NULL DEFAULT NULL AFTER escrow_status');
-- Securite du code PIN : tentatives erronees et blocage apres 3 echecs
CALL lm_add_order_column('pin_failed_attempts', 'TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER delivery_pin_code');
CALL lm_add_order_column('pin_locked_at', 'DATETIME NULL DEFAULT NULL AFTER pin_failed_attempts');
-- Jeton secret du lien de suivi prive de l'acheteur (affiche le code PIN) ; jamais renvoye a l'espace prive
CALL lm_add_order_column('buyer_access_token', 'CHAR(32) NULL DEFAULT NULL AFTER pin_locked_at');

DROP PROCEDURE lm_add_order_column;

CREATE TABLE IF NOT EXISTS merchant_wallets (
  merchant_id INT NOT NULL,
  pending_balance DECIMAL(14, 2) NOT NULL DEFAULT 0.00,   -- fonds bloques (commandes payees en cours de livraison)
  available_balance DECIMAL(14, 2) NOT NULL DEFAULT 0.00, -- fonds liberes (livraisons confirmees par code PIN)
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (merchant_id),
  CONSTRAINT chk_merchant_wallets_pending CHECK (pending_balance >= 0),
  CONSTRAINT chk_merchant_wallets_available CHECK (available_balance >= 0),
  CONSTRAINT fk_merchant_wallets_merchant
    FOREIGN KEY (merchant_id) REFERENCES users(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Journal d'audit : chaque mouvement, avec les soldes resultants. Une seule ligne par type et par commande
-- (pas de double blocage ni de double liberation, meme en cas de requetes concurrentes).
CREATE TABLE IF NOT EXISTS escrow_transactions (
  id INT NOT NULL AUTO_INCREMENT,
  order_id INT NOT NULL,
  merchant_id INT NOT NULL,
  type ENUM('hold','release','refund') NOT NULL,
  amount DECIMAL(14, 2) NOT NULL,
  pending_balance_after DECIMAL(14, 2) NOT NULL,
  available_balance_after DECIMAL(14, 2) NOT NULL,
  actor_id INT NULL DEFAULT NULL,           -- livreur (liberation), administrateur ou livreur (remboursement), NULL (paiement)
  reason VARCHAR(100) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE INDEX uq_escrow_transactions_order_type (order_id, type),
  INDEX idx_escrow_transactions_merchant (merchant_id, created_at),
  CONSTRAINT chk_escrow_transactions_amount CHECK (amount > 0),
  CONSTRAINT fk_escrow_transactions_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_escrow_transactions_merchant FOREIGN KEY (merchant_id) REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
