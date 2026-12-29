// SMS transactionnel AU CLIENT : code de suivi et code secret de remise de sa commande.
// Distinct du canal « sms » (alertes internes vers une liste fixe) : ici le destinataire est le client.
//
// Interrupteur : CUSTOMER_SMS_ENABLED=true (desactive par defaut : un SMS est payant).
// Meme passerelle HTTP que le canal SMS : SMS_API_URL, SMS_API_KEY, SMS_SENDER.
// Declenchement : paiement confirme (checkout boutique) ou commande saisie par un marchand.
// Les journaux ne contiennent jamais le code ni le numero complet du client.
import pool from '../../config/db.js';
import { ORDER_EVENTS } from '../../events/orderEvents.js';

const LOG_PREFIX = '[CustomerPinSms]';
const TIMEOUT_MS = 5000;

const readConfig = () => ({
  enabled: process.env.CUSTOMER_SMS_ENABLED?.trim().toLowerCase() === 'true',
  apiUrl: process.env.SMS_API_URL?.trim() || '',
  apiKey: process.env.SMS_API_KEY?.trim() || '',
  sender: process.env.SMS_SENDER?.trim() || 'LastMile'
});

/** Numero au format international (+237...) ou null s'il n'est pas exploitable. */
export const toInternationalPhone = (value) => {
  const digits = String(value || '').replace(/[^\d+]/g, '');
  if (/^\+\d{8,15}$/.test(digits)) return digits;
  if (/^237\d{9}$/.test(digits)) return `+${digits}`;
  if (/^6\d{8}$/.test(digits)) return `+237${digits}`;
  return null;
};

const maskPhone = (phone) => `${phone.slice(0, 4)}•••${phone.slice(-2)}`;

export const buildPinMessage = ({ trackingCode, pin }) => (
  `Last-Mile : commande ${trackingCode} confirmee. Code de remise : ${pin}. `
  + 'Donnez-le au livreur uniquement a la reception de votre colis. Ne le communiquez a personne d\'autre.'
);

/** Envoie le SMS d'une commande ; ne leve jamais d'exception. Renvoie { sent, reason }. */
export const sendOrderPinSms = async (orderId) => {
  const config = readConfig();
  if (!config.enabled) return { sent: false, reason: 'disabled' };
  if (!config.apiUrl || !config.apiKey) {
    console.warn(`${LOG_PREFIX} Configuration incomplete (SMS_API_URL / SMS_API_KEY).`);
    return { sent: false, reason: 'not_configured' };
  }

  try {
    const [rows] = await pool.query('SELECT tracking_code, delivery_pin_code, client_phone FROM orders WHERE id = ?', [orderId]);
    const order = rows[0];
    if (!order?.delivery_pin_code || !order.tracking_code) return { sent: false, reason: 'no_pin' };
    const phone = toInternationalPhone(order.client_phone);
    if (!phone) return { sent: false, reason: 'invalid_phone' };

    const response = await fetch(config.apiUrl, {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: config.sender, to: [phone], message: buildPinMessage({ trackingCode: order.tracking_code, pin: order.delivery_pin_code }) }),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    if (!response.ok) {
      console.warn(`${LOG_PREFIX} Echec d'envoi pour la commande #${orderId} vers ${maskPhone(phone)} (HTTP ${response.status}).`);
      return { sent: false, reason: `http_${response.status}` };
    }
    console.log(`${LOG_PREFIX} Code de remise envoye pour la commande #${orderId} vers ${maskPhone(phone)}.`);
    return { sent: true };
  } catch (error) {
    console.warn(`${LOG_PREFIX} Echec d'envoi pour la commande #${orderId} : ${error.name === 'TimeoutError' ? 'delai depasse' : error.message}`);
    return { sent: false, reason: 'error' };
  }
};

const PIN_EVENTS = new Set([ORDER_EVENTS.ORDER_CREATED, ORDER_EVENTS.PAYMENT_CONFIRMED]);

export const buildReleaseMessage = ({ trackingCode }) => (
  `Last-Mile : votre colis ${trackingCode} a ete remis. Votre paiement, bloque en sequestre, est maintenant verse au vendeur. Merci !`
);

/** Remise validee : confirmation au client (meme passerelle, meme interrupteur). */
export const sendReleaseSms = async (orderId) => {
  const config = readConfig();
  if (!config.enabled || !config.apiUrl || !config.apiKey) return { sent: false, reason: 'disabled' };
  try {
    const [rows] = await pool.query('SELECT tracking_code, client_phone FROM orders WHERE id = ?', [orderId]);
    const phone = toInternationalPhone(rows[0]?.client_phone);
    if (!rows[0]?.tracking_code || !phone) return { sent: false, reason: 'invalid_order' };
    const response = await fetch(config.apiUrl, {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: config.sender, to: [phone], message: buildReleaseMessage({ trackingCode: rows[0].tracking_code }) }),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    return response.ok ? { sent: true } : { sent: false, reason: `http_${response.status}` };
  } catch (error) {
    console.warn(`${LOG_PREFIX} Echec de la confirmation de remise pour la commande #${orderId} : ${error.message}`);
    return { sent: false, reason: 'error' };
  }
};

/**
 * Appele par l'unique abonne du bus (notifications/index.js) pour chaque evenement :
 * commande saisie par un marchand (order.created) ou paiement confirme (payment.confirmed).
 */
export const handleCustomerPinEvent = (eventName, payload) => {
  if (PIN_EVENTS.has(eventName) && payload?.orderId) void sendOrderPinSms(payload.orderId);
  if (eventName === ORDER_EVENTS.ESCROW_RELEASED && payload?.orderId) void sendReleaseSms(payload.orderId);
};

export const describeCustomerPinSms = () => `${LOG_PREFIX} ${readConfig().enabled ? 'actif' : 'desactive (CUSTOMER_SMS_ENABLED)'}`;
