// « Pin GPS + Repere visuel » : validation du point de livraison, du repere et generation du code PIN.
import { randomInt } from 'node:crypto';

// Zone desservie : agglomeration de Douala (marge incluse). Un point hors zone est une erreur de saisie.
export const SERVICE_AREA = Object.freeze({ minLat: 3.85, maxLat: 4.25, minLng: 9.55, maxLng: 9.95 });
export const LANDMARK_MIN_LENGTH = 8;
export const LANDMARK_MAX_LENGTH = 255;
const FINAL_STATUSES = "('delivered', 'failed', 'cancelled')";

const httpError = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });

/**
 * Point exact de livraison : { latitude, longitude } ou null si absent.
 * Leve une erreur 400 si le point est invalide ou hors de la zone desservie.
 */
export const readDeliveryPoint = (input) => {
  if (input === undefined || input === null) return null;
  if (typeof input !== 'object' || Array.isArray(input)) throw httpError('Point de livraison invalide.');
  const latitude = Number(input.latitude ?? input.lat);
  const longitude = Number(input.longitude ?? input.lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) throw httpError('Point de livraison invalide.');
  const { minLat, maxLat, minLng, maxLng } = SERVICE_AREA;
  if (latitude < minLat || latitude > maxLat || longitude < minLng || longitude > maxLng) {
    throw httpError('Le point de livraison est hors de la zone desservie (Douala).');
  }
  // Precision du stockage : DECIMAL(10,8) / DECIMAL(11,8)
  return { latitude: Number(latitude.toFixed(8)), longitude: Number(longitude.toFixed(8)) };
};

/** Repere visuel : texte libre nettoye (espaces, caracteres de controle). required : obligatoire. */
export const readLandmark = (value, { required = true } = {}) => {
  if (value === undefined || value === null || (typeof value === 'string' && !value.trim())) {
    if (required) throw httpError('Le repere visuel de livraison est obligatoire.');
    return null;
  }
  if (typeof value !== 'string') throw httpError('Repere visuel invalide.');
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (cleaned.length < LANDMARK_MIN_LENGTH) throw httpError(`Le repere visuel doit contenir au moins ${LANDMARK_MIN_LENGTH} caracteres.`);
  if (cleaned.length > LANDMARK_MAX_LENGTH) throw httpError(`Le repere visuel ne doit pas depasser ${LANDMARK_MAX_LENGTH} caracteres.`);
  return cleaned;
};

/**
 * Code secret de remise a 6 chiffres (aleatoire cryptographique), unique parmi les commandes en cours.
 * connection : connexion MySQL (dans la transaction de creation de la commande).
 */
export const generateDeliveryPin = async (connection) => {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const pin = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const [rows] = await connection.query(
      `SELECT id FROM orders WHERE delivery_pin_code = ? AND status NOT IN ${FINAL_STATUSES} LIMIT 1`,
      [pin]
    );
    if (rows.length === 0) return pin;
  }
  throw httpError('Impossible de generer un code de remise unique. Reessayez.', 503);
};
