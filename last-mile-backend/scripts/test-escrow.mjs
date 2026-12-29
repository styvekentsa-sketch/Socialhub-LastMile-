// Tests d'integration du paiement sequestre (escrow) et de la validation de remise par code PIN :
// commande -> paiement bloque en sequestre -> mauvais code refuse -> bon code accepte -> fonds liberes.
// + blocage apres 3 essais, deblocage administrateur, remboursement sur echec, double validation
// concurrente, lien de suivi prive, portefeuille marchand.
// Vrai serveur (port 3096) + base MySQL locale + passerelle SMS simulee ; donnees de test supprimees.
// Usage (depuis last-mile-backend/) : npm run test:escrow
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const backend = process.argv[2] || fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(join(backend, 'package.json'));
require('dotenv').config({ path: join(backend, '.env') });
const jwt = require('jsonwebtoken');
const { default: pool } = await import(pathToFileURL(join(backend, 'src/config/db.js')).href);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const smsReceived = [];
const smsServer = createServer((req, res) => {
  let body = '';
  req.on('data', (chunk) => { body += chunk; });
  req.on('end', () => { smsReceived.push(JSON.parse(body || '{}')); res.writeHead(200).end('{}'); });
});
await new Promise((r) => smsServer.listen(0, '127.0.0.1', r));

const PORT = 3096;
const API = `http://127.0.0.1:${PORT}/api`;
const logs = [];
const server = spawn(process.execPath, ['src/app.js'], {
  cwd: backend,
  env: {
    ...process.env,
    PORT: String(PORT),
    WHATSAPP_CHANNEL_ENABLED: 'false', TELEGRAM_ENABLED: 'false', SMS_ENABLED: 'false', MESSENGER_ENABLED: 'false', LINKEDIN_ENABLED: 'false',
    CUSTOMER_SMS_ENABLED: 'true', SMS_API_URL: `http://127.0.0.1:${smsServer.address().port}/sms`, SMS_API_KEY: 'test-key',
    FLW_SECRET_KEY: '', FLW_LOCAL_FALLBACK: 'true'
  },
  stdio: ['ignore', 'pipe', 'pipe']
});
server.stdout.on('data', (d) => logs.push(d.toString()));
server.stderr.on('data', (d) => logs.push(d.toString()));
for (let i = 0; i < 60 && !logs.join('').includes(`port ${PORT}`); i++) await sleep(200);

const results = [];
const test = async (name, fn) => {
  try { await fn(); results.push(`PASS ${name}`); } catch (error) { results.push(`FAIL ${name} : ${error.message}`); }
};
const call = async (method, path, { token, body } = {}) => {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: res.status, json: await res.json().catch(() => null) };
};
const tokenFor = (user, role) => jwt.sign({ id: user.id, role, tv: 0 }, process.env.JWT_SECRET, { expiresIn: '10m' });
const wallet = async (merchantId) => {
  const [[row]] = await pool.query('SELECT pending_balance, available_balance FROM merchant_wallets WHERE merchant_id = ?', [merchantId]);
  return { pending: Number(row?.pending_balance || 0), available: Number(row?.available_balance || 0) };
};
const orderRow = async (id) => (await pool.query('SELECT * FROM orders WHERE id = ?', [id]))[0][0];

const sfx = Date.now().toString(36);
const created = { users: [], products: [], orders: [] };
const u = {};
const PRICE = 12500;

try {
  for (const [key, role] of [['merchant', 'merchant'], ['driver', 'driver'], ['otherDriver', 'driver'], ['admin', 'admin']]) {
    const [r] = await pool.query(
      'INSERT INTO users (name, email, password, phone, role, shop_slug) VALUES (?, ?, ?, ?, ?, ?)',
      [`Escrow ${key}`, `escrow-${key}-${sfx}@test.local`, 'x', '+237 690 00 00 00', role, role === 'merchant' ? `escrow-shop-${sfx}` : null]
    );
    created.users.push(r.insertId);
    u[key] = { id: r.insertId };
    u[key].token = tokenFor(u[key], role);
  }
  const [product] = await pool.query(
    'INSERT INTO products (merchant_id, name, description, category, price, image_url, stock) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [u.merchant.id, `Produit sequestre ${sfx}`, 'Test', 'TestEscrow', PRICE, null, 50]
  );
  created.products.push(product.insertId);

  /** Commande payee (simulateur Mobile Money) puis assignee et en livraison. */
  const placeOrder = async (method = 'mtn_momo') => {
    const { status, json } = await call('POST', '/public/checkout', {
      body: {
        shop_slug: `escrow-shop-${sfx}`, payment_method: method, cart: [{ product_id: product.insertId, quantity: 1 }],
        customer: { name: 'Acheteur Sequestre', phone: '+237 699 44 55 66', district: 'Akwa', landmark: 'Portail vert apres la station' }
      }
    });
    assert.equal(status, 201, JSON.stringify(json));
    created.orders.push(json.order.id);
    await pool.query("UPDATE orders SET driver_id = ?, status = 'in_transit' WHERE id = ?", [u.driver.id, json.order.id]);
    return json;
  };

  // ===== Etape A : paiement -> sequestre =====
  let first;
  await test('paiement Mobile Money : commande en sequestre, montant bloque sur le pending du marchand', async () => {
    first = await placeOrder('mtn_momo');
    assert.equal(first.payment_status, 'paid');
    assert.equal(first.order.escrow_status, 'held_in_escrow');
    const row = await orderRow(first.order.id);
    assert.equal(row.escrow_status, 'held_in_escrow');
    assert.deepEqual(await wallet(u.merchant.id), { pending: PRICE, available: 0 });
    const [tx] = await pool.query('SELECT type, amount, pending_balance_after, available_balance_after FROM escrow_transactions WHERE order_id = ?', [first.order.id]);
    assert.deepEqual(tx.map((t) => [t.type, Number(t.amount), Number(t.pending_balance_after), Number(t.available_balance_after)]), [['hold', PRICE, PRICE, 0]]);
  });
  await test('recapitulatif acheteur : code PIN et lien de suivi prive (jeton)', async () => {
    assert.match(first.order.delivery_pin_code, /^\d{6}$/);
    assert.match(first.order.buyer_access_token, /^[0-9a-f]{32}$/);
  });
  await test('suivi public : protection acheteur visible, code PIN uniquement avec le lien prive', async () => {
    const code = (await orderRow(first.order.id)).tracking_code;
    const open = await call('GET', `/public/tracking/${code}`);
    assert.equal(open.status, 200);
    assert.equal(open.json.buyer_protection.escrow_status, 'held_in_escrow');
    assert.equal(open.json.delivery_pin_code, null, 'PIN visible sans le lien prive');
    const wrong = await call('GET', `/public/tracking/${code}?access=${'0'.repeat(32)}`);
    assert.equal(wrong.json.delivery_pin_code, null, 'PIN visible avec un faux jeton');
    const privateLink = await call('GET', `/public/tracking/${code}?access=${first.order.buyer_access_token}`);
    assert.equal(privateLink.json.buyer_access, true);
    assert.equal(privateLink.json.delivery_pin_code, first.order.delivery_pin_code);
  });
  await test('espace prive : ni code PIN ni jeton de l acheteur (livreur et marchand)', async () => {
    for (const token of [u.driver.token, u.merchant.token]) {
      const raw = JSON.stringify((await call('GET', '/orders', { token })).json);
      assert.equal(raw.includes(first.order.buyer_access_token), false, 'jeton expose');
      assert.equal(raw.includes('delivery_pin_code'), false, 'PIN expose');
    }
  });

  // ===== Etape B : preuve de livraison =====
  await test('« livre » sans code : refuse via la route de statut (409 PIN_REQUIRED)', async () => {
    const { status, json } = await call('PUT', `/orders/${first.order.id}/status`, { token: u.driver.token, body: { status: 'delivered' } });
    assert.equal(status, 409);
    assert.equal(json.code, 'PIN_REQUIRED');
    assert.equal((await orderRow(first.order.id)).status, 'in_transit');
  });
  await test('confirm-pin : livreur non assigne (403), format invalide (400), anonyme (401)', async () => {
    assert.equal((await call('POST', `/deliveries/${first.order.id}/confirm-pin`, { token: u.otherDriver.token, body: { pin: first.order.delivery_pin_code } })).status, 403);
    assert.equal((await call('POST', `/deliveries/${first.order.id}/confirm-pin`, { token: u.driver.token, body: { pin: '12ab' } })).status, 400);
    assert.equal((await call('POST', `/deliveries/${first.order.id}/confirm-pin`, { body: { pin: '123456' } })).status, 401);
    assert.equal((await orderRow(first.order.id)).pin_failed_attempts, 0, 'essais non decomptes');
  });
  const wrongPin = (pin) => String((Number(pin) + 1) % 1_000_000).padStart(6, '0');
  await test('mauvais code PIN : 400 explicite, essais restants, fonds toujours bloques', async () => {
    const { status, json } = await call('POST', `/deliveries/${first.order.id}/confirm-pin`, { token: u.driver.token, body: { pin: wrongPin(first.order.delivery_pin_code) } });
    assert.equal(status, 400);
    assert.equal(json.code, 'INVALID_PIN');
    assert.equal(json.attempts_remaining, 2);
    assert.match(json.error, /incorrect/i);
    const row = await orderRow(first.order.id);
    assert.equal(row.status, 'in_transit');
    assert.equal(row.escrow_status, 'held_in_escrow');
    assert.deepEqual(await wallet(u.merchant.id), { pending: PRICE, available: 0 });
  });
  await test('bon code PIN : livree, sequestre libere, fonds bascules vers le solde disponible', async () => {
    const { status, json } = await call('POST', `/deliveries/${first.order.id}/confirm-pin`, { token: u.driver.token, body: { pin: first.order.delivery_pin_code } });
    assert.equal(status, 200, JSON.stringify(json));
    assert.equal(json.status, 'delivered');
    assert.equal(json.escrow_status, 'released_to_merchant');
    assert.equal(json.released_amount, PRICE);
    const row = await orderRow(first.order.id);
    assert.equal(row.status, 'delivered');
    assert.equal(row.escrow_status, 'released_to_merchant');
    assert.ok(row.escrow_released_at, 'date de liberation');
    assert.deepEqual(await wallet(u.merchant.id), { pending: 0, available: PRICE });
    const [tx] = await pool.query("SELECT actor_id, amount FROM escrow_transactions WHERE order_id = ? AND type = 'release'", [first.order.id]);
    assert.equal(tx[0].actor_id, u.driver.id, 'livreur trace dans l audit');
    const [logs] = await pool.query("SELECT changed_by FROM delivery_logs WHERE order_id = ? AND status = 'delivered'", [first.order.id]);
    assert.equal(logs[0]?.changed_by, u.driver.id, 'historique de livraison');
  });
  await test('notification client : SMS de confirmation de remise (bus d evenements)', async () => {
    for (let i = 0; i < 20 && !smsReceived.some((m) => /a ete remis/.test(m.message || '')); i++) await sleep(150);
    const sms = smsReceived.find((m) => /a ete remis/.test(m.message || ''));
    assert.ok(sms, `SMS recus : ${smsReceived.length}`);
    assert.deepEqual(sms.to, ['+237699445566']);
    assert.match(sms.message, /verse au vendeur/);
  });
  await test('double validation : commande cloturee (409), aucun second versement', async () => {
    const { status } = await call('POST', `/deliveries/${first.order.id}/confirm-pin`, { token: u.driver.token, body: { pin: first.order.delivery_pin_code } });
    assert.equal(status, 409);
    assert.deepEqual(await wallet(u.merchant.id), { pending: 0, available: PRICE });
  });

  // ===== Securite : blocage apres 3 essais =====
  await test('3 codes errones : saisie bloquee, meme le bon code est refuse (423), deblocage administrateur', async () => {
    const order = await placeOrder('orange_money');
    const bad = wrongPin(order.order.delivery_pin_code);
    const r1 = await call('POST', `/deliveries/${order.order.id}/confirm-pin`, { token: u.driver.token, body: { pin: bad } });
    const r2 = await call('POST', `/deliveries/${order.order.id}/confirm-pin`, { token: u.driver.token, body: { pin: bad } });
    const r3 = await call('POST', `/deliveries/${order.order.id}/confirm-pin`, { token: u.driver.token, body: { pin: bad } });
    assert.deepEqual([r1.json.attempts_remaining, r2.json.attempts_remaining, r3.json.attempts_remaining], [2, 1, 0]);
    assert.equal(r3.status, 400);
    assert.equal(r3.json.code, 'PIN_LOCKED');
    const locked = await call('POST', `/deliveries/${order.order.id}/confirm-pin`, { token: u.driver.token, body: { pin: order.order.delivery_pin_code } });
    assert.equal(locked.status, 423);
    assert.equal((await orderRow(order.order.id)).escrow_status, 'held_in_escrow', 'fonds toujours bloques');
    const mission = (await call('GET', `/orders/${order.order.id}`, { token: u.driver.token })).json;
    assert.equal(mission.pin_locked, true);
    assert.equal((await call('POST', `/deliveries/${order.order.id}/unlock-pin`, { token: u.driver.token })).status, 403, 'livreur ne peut pas debloquer');
    assert.equal((await call('POST', `/deliveries/${order.order.id}/unlock-pin`, { token: u.admin.token })).status, 200);
    const ok = await call('POST', `/deliveries/${order.order.id}/confirm-pin`, { token: u.driver.token, body: { pin: order.order.delivery_pin_code } });
    assert.equal(ok.status, 200);
    assert.deepEqual(await wallet(u.merchant.id), { pending: 0, available: PRICE * 2 });
  });

  // ===== Concurrence : un seul versement =====
  await test('validations simultanees du bon code : une seule liberation des fonds', async () => {
    const order = await placeOrder();
    const attempts = await Promise.all(Array.from({ length: 4 }, () => call('POST', `/deliveries/${order.order.id}/confirm-pin`, { token: u.driver.token, body: { pin: order.order.delivery_pin_code } })));
    assert.equal(attempts.filter((r) => r.status === 200).length, 1, attempts.map((r) => r.status).join(','));
    const [tx] = await pool.query("SELECT COUNT(*) AS n FROM escrow_transactions WHERE order_id = ? AND type = 'release'", [order.order.id]);
    assert.equal(Number(tx[0].n), 1);
    assert.deepEqual(await wallet(u.merchant.id), { pending: 0, available: PRICE * 3 });
  });

  // ===== Echec de livraison : remboursement =====
  await test('livraison en echec : fonds sortis du sequestre (rembourses), solde disponible inchange', async () => {
    const order = await placeOrder();
    assert.deepEqual(await wallet(u.merchant.id), { pending: PRICE, available: PRICE * 3 });
    const { status } = await call('PUT', `/orders/${order.order.id}/status`, { token: u.driver.token, body: { status: 'failed' } });
    assert.equal(status, 200);
    const row = await orderRow(order.order.id);
    assert.equal(row.escrow_status, 'refunded');
    assert.deepEqual(await wallet(u.merchant.id), { pending: 0, available: PRICE * 3 });
    const [tx] = await pool.query("SELECT type FROM escrow_transactions WHERE order_id = ? ORDER BY id", [order.order.id]);
    assert.deepEqual(tx.map((t) => t.type), ['hold', 'refund']);
  });

  // ===== Portefeuille du marchand =====
  await test('GET /merchant/wallet : soldes et historique des liberations (marchand uniquement)', async () => {
    const { status, json } = await call('GET', '/merchant/wallet', { token: u.merchant.token });
    assert.equal(status, 200);
    assert.equal(json.pending_balance, 0);
    assert.equal(json.available_balance, PRICE * 3);
    assert.equal(json.currency, 'XAF');
    const types = json.transactions.map((t) => t.type);
    assert.equal(types.filter((t) => t === 'release').length, 3);
    assert.equal(types.filter((t) => t === 'refund').length, 1);
    assert.ok(json.transactions.every((t) => /^LM-/.test(t.tracking_code)), 'code de suivi de chaque mouvement');
    assert.equal((await call('GET', '/merchant/wallet', { token: u.driver.token })).status, 403);
  });
} catch (error) {
  results.push(`FAIL preparation : ${error.stack}`);
} finally {
  if (created.orders.length) {
    await pool.query('DELETE FROM escrow_transactions WHERE order_id IN (?)', [created.orders]);
    await pool.query('DELETE FROM delivery_logs WHERE order_id IN (?)', [created.orders]);
    await pool.query('DELETE FROM order_items WHERE order_id IN (?)', [created.orders]);
    await pool.query('DELETE FROM orders WHERE id IN (?)', [created.orders]);
  }
  if (created.users.length) await pool.query('DELETE FROM merchant_wallets WHERE merchant_id IN (?)', [created.users]);
  if (created.products.length) await pool.query('DELETE FROM products WHERE id IN (?)', [created.products]);
  if (created.users.length) await pool.query('DELETE FROM users WHERE id IN (?)', [created.users]);
  console.log(`\nNettoyage : ${created.orders.length} commandes, ${created.users.length} comptes, portefeuille de test supprimes.`);
  server.kill();
  smsServer.close();
  await pool.end();
}

console.log(results.join('\n'));
const failed = results.filter((line) => line.startsWith('FAIL')).length;
console.log(`\n${results.length - failed}/${results.length} tests reussis`);
if (failed) {
  console.log('\n--- Journal du serveur (fin) ---\n' + logs.join('').slice(-3000));
  process.exitCode = 1;
}
