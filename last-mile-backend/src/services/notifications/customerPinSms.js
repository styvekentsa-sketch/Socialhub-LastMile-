// SMS transactionnel AU CLIENT : code de suivi et code secret de remise de sa commande.
// Distinct du canal « sms » (alertes internes vers une liste fixe) : ici le destinataire est le client.
//
// Interrupteur : CUSTOMER_SMS_ENABLED=true (desactive par defaut : un SMS est payant).
// Meme passerelle HTTP que le canal SMS : SMS_API_URL, SMS_API_KEY, SMS_SENDER.
// Declenchement : paiement confirme (checkout boutique) ou commande saisie par un marchand.
// Les journaux ne contiennent jamais le code ni le numero complet du client.
import pool from '../../config/db.js';
import { ORDER_EVENTS, orderEvents } from '../../events/orderEvents.js';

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

let isRegistered = false;

/** Abonnement au bus : commande marchand creee, ou paiement confirme (checkout boutique). */
export const registerCustomerPinSms = () => {
  if (isRegistered) return;
  orderEvents.on(ORDER_EVENTS.ORDER_CREATED, ({ orderId }) => { void sendOrderPinSms(orderId); });
  orderEvents.on(ORDER_EVENTS.PAYMENT_CONFIRMED, ({ orderId }) => { void sendOrderPinSms(orderId); });
  isRegistered = true;
  console.log(`${LOG_PREFIX} ${readConfig().enabled ? 'actif' : 'desactive (CUSTOMER_SMS_ENABLED)'}`);
};
