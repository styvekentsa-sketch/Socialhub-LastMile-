-- 014 : « Pin GPS + Repere visuel de livraison » (adresses imprecises des quartiers de Douala).
-- (Numero 014 : 012 et 013 sont deja utilises par user_settings et legal_consent.)
-- - delivery_lat / delivery_lng : point exact choisi par le client sur la carte (GPS ou marqueur ajuste)
--   latitude / longitude existants restent le centre du quartier (repli si le client n'a pas pose de point)
-- - landmark_description : repere visuel (« Portail noir a 50 m apres la boulangerie »)
-- - landmark_photo_url    : cle de stockage PRIVEE de la photo du repere (jamais une URL publique ;
--                           servie uniquement via GET /api/orders/:id/landmark-photo, authentifie)
-- - delivery_pin_code     : code secret a 6 chiffres remis au client ; jamais renvoye au livreur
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

CALL lm_add_order_column('delivery_lat', 'DECIMAL(10,8) NULL DEFAULT NULL AFTER longitude');
CALL lm_add_order_column('delivery_lng', 'DECIMAL(11,8) NULL DEFAULT NULL AFTER delivery_lat');
CALL lm_add_order_column('landmark_description', 'VARCHAR(255) NULL DEFAULT NULL AFTER delivery_lng');
CALL lm_add_order_column('landmark_photo_url', 'VARCHAR(500) NULL DEFAULT NULL AFTER landmark_description');
CALL lm_add_order_column('delivery_pin_code', 'VARCHAR(6) NULL DEFAULT NULL AFTER landmark_photo_url');

DROP PROCEDURE lm_add_order_column;
