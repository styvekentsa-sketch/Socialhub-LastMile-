-- 013 : Cadre juridique - tracabilite du consentement et droit a l'oubli.
-- - users.terms_accepted_at : date d'acceptation des CGU / politique de confidentialite (inscription marchand et livreur)
-- - users.terms_version     : version des conditions acceptees (ex. 2026-12-10)
-- - users.deleted_at        : compte desactive et anonymise (DELETE /api/settings/account) ; les commandes sont conservees
-- Rejouable sans erreur.

DROP PROCEDURE IF EXISTS lm_add_user_column;
CREATE PROCEDURE lm_add_user_column(IN column_name_in VARCHAR(64), IN definition_in VARCHAR(255))
BEGIN
  IF (SELECT COUNT(*) FROM information_schema.columns
      WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = column_name_in) = 0 THEN
    SET @lm_sql = CONCAT('ALTER TABLE users ADD COLUMN ', column_name_in, ' ', definition_in);
    PREPARE lm_statement FROM @lm_sql;
    EXECUTE lm_statement;
    DEALLOCATE PREPARE lm_statement;
  END IF;
END;

CALL lm_add_user_column('terms_accepted_at', 'DATETIME NULL DEFAULT NULL AFTER ui_language');
CALL lm_add_user_column('terms_version', 'VARCHAR(20) NULL DEFAULT NULL AFTER terms_accepted_at');
CALL lm_add_user_column('deleted_at', 'DATETIME NULL DEFAULT NULL AFTER terms_version');

DROP PROCEDURE lm_add_user_column;
