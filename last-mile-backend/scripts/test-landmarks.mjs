// Tests d'integration « Pin GPS + Repere visuel de livraison » :
// photo du repere (stockage prive, nettoyage EXIF), checkout (point GPS, repere, code PIN secret),
// masquage du PIN cote livreur et marchand, photo servie aux seuls ayants droit, SMS du PIN au client.
// Vrai serveur (port 3097) + base MySQL locale + passerelle SMS simulee ; donnees de test supprimees.
// Usage (depuis last-mile-backend/) : npm run test:landmarks
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, unlinkSync } from 'node:fs';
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

// ---------- Passerelle SMS simulee (aucun SMS reel) ----------
const smsReceived = [];
const smsServer = createServer((req, res) => {
  let body = '';
  req.on('data', (chunk) => { body += chunk; });
  req.on('end', () => {
    smsReceived.push({ auth: req.headers.authorization, body: JSON.parse(body || '{}') });
    res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"ok":true}');
  });
});
await new Promise((r) => smsServer.listen(0, '127.0.0.1', r));
const SMS_URL = `http://127.0.0.1:${smsServer.address().port}/sms`;

const PORT = 3097;
const API = `http://127.0.0.1:${PORT}/api`;
const logs = [];
const server = spawn(process.execPath, ['src/app.js'], {
  cwd: backend,
  env: {
    ...process.env,
    PORT: String(PORT),
    WHATSAPP_CHANNEL_ENABLED: 'false', TELEGRAM_ENABLED: 'false', SMS_ENABLED: 'false', MESSENGER_ENABLED: 'false', LINKEDIN_ENABLED: 'false',
    CUSTOMER_SMS_ENABLED: 'true', SMS_API_URL: SMS_URL, SMS_API_KEY: 'test-key', SMS_SENDER: 'LastMile',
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
  return { status: res.status, json: await res.json().catch(() => null), headers: res.headers };
};
const upload = async (bytes, mime, filename) => {
  const form = new FormData();
  form.append('photo', new Blob([bytes], { type: mime }), filename);
  const res = await fetch(`${API}/public/landmark-photos`, { method: 'POST', body: form });
  return { status: res.status, json: await res.json().catch(() => null) };
};
const tokenFor = (user, role) => jwt.sign({ id: user.id, role, tv: 0 }, process.env.JWT_SECRET, { expiresIn: '10m' });

// JPEG minimal contenant un segment EXIF (APP1) avec un marqueur de position a effacer
const EXIF_MARKER = 'GPS-SECRET-4.0511-9.7085';
const exifPayload = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), Buffer.from(EXIF_MARKER)]);
const jpegWithExif = Buffer.concat([
  Buffer.from([0xff, 0xd8]),
  Buffer.from([0xff, 0xe1]), Buffer.from([(exifPayload.length + 2) >> 8, (exifPayload.length + 2) & 0xff]), exifPayload,
  Buffer.from([0xff, 0xdb, 0x00, 0x04, 0x00, 0x00]),
  Buffer.from([0xff, 0xda, 0x00, 0x02]), Buffer.from('donnees-image'), Buffer.from([0xff, 0xd9])
]);

const sfx = Date.now().toString(36);
const created = { users: [], products: [], orders: [], photos: [] };
const ids = {};
const landmarksDir = join(backend, 'storage', 'landmarks');

try {
  // ---------- Comptes et produit de test ----------
  for (const [key, role] of [['merchant', 'merchant'], ['driver', 'driver'], ['otherDriver', 'driver']]) {
    const [r] = await pool.query(
      'INSERT INTO users (name, email, password, phone, role, shop_slug) VALUES (?, ?, ?, ?, ?, ?)',
      [`Landmark ${key}`, `landmark-${key}-${sfx}@test.local`, 'x', '+237 690 00 00 00', role, role === 'merchant' ? `landmark-shop-${sfx}` : null]
    );
    created.users.push(r.insertId);
    ids[key] = { id: r.insertId };
  }
  const [product] = await pool.query(
    'INSERT INTO products (merchant_id, name, description, category, price, image_url, stock) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [ids.merchant.id, `Produit repere ${sfx}`, 'Test', 'TestLandmark', 2500, null, 20]
  );
  created.products.push(product.insertId);
  const slug = `landmark-shop-${sfx}`;
  const baseCheckout = {
    shop_slug: slug,
    payment_method: 'orange_money',
    cart: [{ product_id: product.insertId, quantity: 1 }],
    customer: { name: 'Client Repere', phone: '+237 699 12 34 56', district: 'Bonamoussadi', landmark: 'Portail noir a 50 m apres la boulangerie' }
  };

  // ===== Photo du repere =====
  await test('photo : fichier non image refuse (signature controlee)', async () => {
    const { status } = await upload(Buffer.from('ceci n est pas une image'), 'image/png', 'faux.png');
    assert.equal(status, 400);
  });
  await test('photo : format non accepte refuse', async () => {
    const { status } = await upload(Buffer.from('GIF89a'), 'image/gif', 'anim.gif');
    assert.equal(status, 400);
  });
  await test('photo : JPEG accepte, identifiant opaque, metadonnees EXIF (GPS) retirees', async () => {
    const { status, json } = await upload(jpegWithExif, 'image/jpeg', 'portail.jpg');
    assert.equal(status, 201, JSON.stringify(json));
    assert.match(json.photo_id, /^[0-9a-f-]{36}\.jpg$/);
    const stored = readFileSync(join(landmarksDir, 'pending', json.photo_id));
    assert.equal(stored.includes(Buffer.from(EXIF_MARKER)), false, 'EXIF encore present');
    assert.equal(stored[0], 0xff); assert.equal(stored[1], 0xd8);
    assert.ok(stored.includes(Buffer.from('donnees-image')), 'image conservee');
    ids.photoId = json.photo_id;
  });
  await test('photo : jamais servie en statique (dossier public)', async () => {
    const res = await fetch(`http://127.0.0.1:${PORT}/uploads/landmarks/pending/${ids.photoId}`);
    assert.notEqual(res.status, 200);
  });

  // ===== Checkout : validation =====
  await test('checkout : repere visuel obligatoire', async () => {
    const body = { ...baseCheckout, customer: { ...baseCheckout.customer, landmark: '' } };
    assert.equal((await call('POST', '/public/checkout', { body })).status, 400);
    const short = { ...baseCheckout, customer: { ...baseCheckout.customer, landmark: 'court' } };
    assert.equal((await call('POST', '/public/checkout', { body: short })).status, 400);
  });
  await test('checkout : point GPS hors de Douala ou invalide refuse', async () => {
    for (const point of [{ latitude: 3.848, longitude: 11.502 }, { latitude: 'abc', longitude: 9.7 }, { latitude: 4.05 }]) {
      const { status } = await call('POST', '/public/checkout', { body: { ...baseCheckout, delivery_point: point } });
      assert.equal(status, 400, JSON.stringify(point));
    }
  });
  await test('checkout : identifiant de photo invalide ou inconnu refuse', async () => {
    for (const photo of ['../../.env', '00000000-0000-4000-8000-000000000000.jpg']) {
      const { status } = await call('POST', '/public/checkout', { body: { ...baseCheckout, landmark_photo_id: photo } });
      assert.equal(status, 400, photo);
    }
  });

  // ===== Checkout : enregistrement et code PIN =====
  await test('checkout : point GPS, repere et photo enregistres ; code PIN secret a 6 chiffres genere', async () => {
    const { status, json } = await call('POST', '/public/checkout', {
      body: { ...baseCheckout, delivery_point: { latitude: 4.0911234, longitude: 9.7467891 }, landmark_photo_id: ids.photoId }
    });
    assert.equal(status, 201, JSON.stringify(json));
    created.orders.push(json.order.id);
    ids.orderId = json.order.id;
    ids.paymentReference = json.payment_reference;
    assert.equal(json.payment_status, 'paid');
    assert.match(json.order.delivery_pin_code, /^\d{6}$/, 'PIN dans le recapitulatif du client');
    const [[row]] = await pool.query('SELECT delivery_lat, delivery_lng, latitude, landmark_description, landmark_photo_url, delivery_pin_code FROM orders WHERE id = ?', [json.order.id]);
    assert.equal(Number(row.delivery_lat), 4.0911234);
    assert.equal(Number(row.delivery_lng), 9.7467891);
    assert.ok(Number(row.latitude), 'centre du quartier conserve');
    assert.equal(row.landmark_description, 'Portail noir a 50 m apres la boulangerie');
    assert.equal(row.landmark_photo_url, `landmarks/${ids.photoId}`);
    assert.equal(row.delivery_pin_code, json.order.delivery_pin_code);
    assert.equal(existsSync(join(landmarksDir, ids.photoId)), true, 'photo rattachee a la commande');
    assert.equal(existsSync(join(landmarksDir, 'pending', ids.photoId)), false, 'photo retiree des envois en attente');
    created.photos.push(ids.photoId);
    ids.pin = row.delivery_pin_code;
  });
  await test('checkout sans GPS : commande acceptee, point exact vide (repli sur le quartier)', async () => {
    const { status, json } = await call('POST', '/public/checkout', { body: baseCheckout });
    assert.equal(status, 201);
    created.orders.push(json.order.id);
    const [[row]] = await pool.query('SELECT delivery_lat, delivery_lng, landmark_photo_url, delivery_pin_code FROM orders WHERE id = ?', [json.order.id]);
    assert.equal(row.delivery_lat, null);
    assert.equal(row.landmark_photo_url, null);
    assert.match(row.delivery_pin_code, /^\d{6}$/);
    assert.notEqual(row.delivery_pin_code, ids.pin, 'codes distincts entre commandes en cours');
  });
  await test('recapitulatif client (GET /payments/:reference) : code PIN present une fois paye', async () => {
    const { status, json } = await call('GET', `/public/payments/${ids.paymentReference}`);
    assert.equal(status, 200);
    assert.equal(json.order.delivery_pin_code, ids.pin);
  });
  await test('suivi public par code : aucun code PIN ni repere expose', async () => {
    const [[{ tracking_code: code }]] = await pool.query('SELECT tracking_code FROM orders WHERE id = ?', [ids.orderId]);
    const { status, json } = await call('GET', `/public/tracking/${code}`);
    assert.equal(status, 200);
    const raw = JSON.stringify(json);
    assert.equal(raw.includes(ids.pin), false, 'PIN expose');
    assert.equal(raw.includes('boulangerie'), false, 'repere expose');
    assert.equal(raw.includes('4.0911'), false, 'position exacte exposee');
  });
  await test('notification : SMS du code PIN envoye au client (passerelle simulee)', async () => {
    for (let i = 0; i < 20 && !smsReceived.some((m) => m.body.message?.includes(ids.pin)); i++) await sleep(150);
    const sms = smsReceived.find((m) => m.body.message?.includes(ids.pin));
    assert.ok(sms, `SMS recus : ${smsReceived.length}`);
    assert.deepEqual(sms.body.to, ['+237699123456']);
    assert.equal(sms.auth, 'Bearer test-key');
    assert.match(sms.body.message, /Code de remise : \d{6}/);
  });

  // ===== Espace prive : PIN masque, repere et photo pour les ayants droit =====
  await pool.query("UPDATE orders SET driver_id = ?, status = 'assigned' WHERE id = ?", [ids.driver.id, ids.orderId]);
  const driverToken = tokenFor(ids.driver, 'driver');
  const otherDriverToken = tokenFor(ids.otherDriver, 'driver');
  const merchantToken = tokenFor(ids.merchant, 'merchant');

  await test('livreur : fiche de mission avec repere, point exact et photo, SANS code PIN', async () => {
    const { status, json } = await call('GET', `/orders/${ids.orderId}`, { token: driverToken });
    assert.equal(status, 200);
    assert.equal(json.delivery_pin_code, undefined);
    assert.equal(json.landmark_photo_url, undefined, 'cle de stockage interne exposee');
    assert.equal(json.has_delivery_pin, true);
    assert.equal(json.landmark_description, 'Portail noir a 50 m apres la boulangerie');
    assert.equal(Number(json.delivery_lat), 4.0911234);
    assert.equal(json.landmark_photo, `/api/orders/${ids.orderId}/landmark-photo`);
    assert.equal(JSON.stringify(json).includes(ids.pin), false, 'PIN present dans la reponse');
  });
  await test('livreur : liste des missions et etat de suivi sans code PIN', async () => {
    const list = await call('GET', '/orders', { token: driverToken });
    const mission = list.json.find((o) => o.id === ids.orderId);
    assert.ok(mission, 'mission listee');
    assert.equal(JSON.stringify(list.json).includes('delivery_pin_code'), false);
    const state = await call('GET', `/orders/${ids.orderId}/tracking-state`, { token: driverToken });
    assert.equal(state.status, 200);
    assert.equal(state.json.delivery_pin_code, undefined);
  });
  await test('marchand : PIN egalement masque dans ses listes', async () => {
    const list = await call('GET', '/orders', { token: merchantToken });
    assert.equal(JSON.stringify(list.json).includes('delivery_pin_code'), false);
  });
  await test('photo du repere : livreur assigne et marchand oui, autre livreur et anonyme non', async () => {
    const asDriver = await fetch(`${API}/orders/${ids.orderId}/landmark-photo`, { headers: { Authorization: `Bearer ${driverToken}` } });
    assert.equal(asDriver.status, 200);
    assert.match(asDriver.headers.get('content-type'), /image\/jpeg/);
    assert.match(asDriver.headers.get('cache-control'), /no-store/);
    assert.equal(Buffer.from(await asDriver.arrayBuffer()).includes(Buffer.from(EXIF_MARKER)), false);
    const asMerchant = await fetch(`${API}/orders/${ids.orderId}/landmark-photo`, { headers: { Authorization: `Bearer ${merchantToken}` } });
    assert.equal(asMerchant.status, 200);
    const asOther = await fetch(`${API}/orders/${ids.orderId}/landmark-photo`, { headers: { Authorization: `Bearer ${otherDriverToken}` } });
    assert.equal(asOther.status, 403);
    assert.equal((await fetch(`${API}/orders/${ids.orderId}/landmark-photo`)).status, 401);
    const withoutPhoto = await fetch(`${API}/orders/${created.orders[1]}/landmark-photo`, { headers: { Authorization: `Bearer ${merchantToken}` } });
    assert.equal(withoutPhoto.status, 404);
  });

  // ===== Commande saisie par le marchand =====
  await test('commande marchand : repere et point exact facultatifs, PIN genere et remis au marchand', async () => {
    const { status, json } = await call('POST', '/orders', {
      token: merchantToken,
      body: {
        client_name: 'Client Telephone', client_phone: '+237 677 00 11 22', delivery_address: 'Deido, Douala',
        latitude: 4.0676, longitude: 9.7067,
        delivery_point: { latitude: 4.0681, longitude: 9.7072 }, landmark_description: 'Maison bleue derriere l eglise'
      }
    });
    assert.equal(status, 201, JSON.stringify(json));
    created.orders.push(json.orderId);
    assert.match(json.delivery_pin_code, /^\d{6}$/);
    const [[row]] = await pool.query('SELECT delivery_lat, landmark_description, delivery_pin_code FROM orders WHERE id = ?', [json.orderId]);
    assert.equal(Number(row.delivery_lat), 4.0681);
    assert.equal(row.landmark_description, 'Maison bleue derriere l eglise');
    assert.equal(row.delivery_pin_code, json.delivery_pin_code);
    const minimal = await call('POST', '/orders', { token: merchantToken, body: { client_name: 'Sans Repere', client_phone: '+237 677 00 11 23', delivery_address: 'Akwa' } });
    assert.equal(minimal.status, 201, 'repere facultatif pour le marchand');
    created.orders.push(minimal.json.orderId);
  });
} catch (error) {
  results.push(`FAIL preparation : ${error.stack}`);
} finally {
  if (created.orders.length) {
    await pool.query('DELETE FROM delivery_logs WHERE order_id IN (?)', [created.orders]);
    await pool.query('DELETE FROM order_items WHERE order_id IN (?)', [created.orders]);
    await pool.query('DELETE FROM orders WHERE id IN (?)', [created.orders]);
  }
  if (created.products.length) await pool.query('DELETE FROM products WHERE id IN (?)', [created.products]);
  // Portefeuille de sequestre du marchand de test (cree au paiement)
  if (created.users.length) await pool.query('DELETE FROM merchant_wallets WHERE merchant_id IN (?)', [created.users]);
  if (created.users.length) await pool.query('DELETE FROM users WHERE id IN (?)', [created.users]);
  for (const photo of created.photos) {
    try { unlinkSync(join(landmarksDir, photo)); } catch { /* deja supprimee */ }
  }
  console.log(`\nNettoyage : ${created.orders.length} commandes, ${created.users.length} comptes, ${created.photos.length} photo(s) de test supprimes.`);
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
