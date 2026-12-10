// Stockage PRIVE des photos de repere de livraison (devanture, portail, carrefour).
// Une photo de domicile est une donnee personnelle : elle est rangee hors de public/ (aucune URL statique)
// et servie uniquement par GET /api/orders/:id/landmark-photo (marchand, livreur assigne, administrateur).
//
// Flux : 1) POST /api/public/landmark-photos -> fichier « en attente » + identifiant opaque
//        2) le checkout reference cet identifiant -> le fichier est deplace vers les photos de commandes
// Les fichiers en attente non utilises sont supprimes apres PENDING_TTL_MS.
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { open, readdir, rename, stat, unlink, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';

export const landmarksDirectory = fileURLToPath(new URL('../../storage/landmarks/', import.meta.url));
const pendingDirectory = path.join(landmarksDirectory, 'pending');
mkdirSync(pendingDirectory, { recursive: true });

const PENDING_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_BYTES = 5 * 1024 * 1024;
const EXTENSIONS = new Map([['image/jpeg', '.jpg'], ['image/png', '.png'], ['image/webp', '.webp']]);
export const PHOTO_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$/;

const signatures = {
  '.jpg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  '.png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  '.webp': (b) => b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP'
};

export const landmarkPhotoUpload = multer({
  storage: multer.diskStorage({
    destination: pendingDirectory,
    filename: (req, file, callback) => callback(null, `${randomUUID()}${EXTENSIONS.get(file.mimetype)}`)
  }),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, file, callback) => {
    if (!EXTENSIONS.has(file.mimetype)) {
      callback(Object.assign(new Error('Formats acceptes : JPEG, PNG ou WebP.'), { statusCode: 400 }));
      return;
    }
    callback(null, true);
  }
}).single('photo');

const removeQuietly = async (filePath) => {
  try {
    await unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('[landmarkStorage] Suppression impossible :', error.message);
  }
};

/**
 * Retire les metadonnees EXIF d'un JPEG (segments APP1), dont la position GPS et le modele d'appareil.
 * Le point de livraison est deja saisi explicitement : la photo n'a pas a en transporter d'autres.
 */
const stripJpegMetadata = (buffer) => {
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8) return buffer;
  const parts = [buffer.subarray(0, 2)];
  let offset = 2;
  while (offset + 4 <= buffer.length && buffer[offset] === 0xff) {
    const marker = buffer[offset + 1];
    // Debut des donnees image (SOS) : le reste est copie tel quel
    if (marker === 0xda) break;
    const length = buffer.readUInt16BE(offset + 2);
    const segmentEnd = offset + 2 + length;
    if (segmentEnd > buffer.length) return buffer;
    if (marker !== 0xe1) parts.push(buffer.subarray(offset, segmentEnd));
    offset = segmentEnd;
  }
  parts.push(buffer.subarray(offset));
  return Buffer.concat(parts);
};

/** Controle du contenu reel du fichier envoye, nettoyage EXIF ; renvoie l'identifiant opaque. */
export const acceptUploadedPhoto = async (file) => {
  const extension = path.extname(file.filename);
  const handle = await open(file.path, 'r');
  try {
    const header = Buffer.alloc(12);
    const { bytesRead } = await handle.read(header, 0, 12, 0);
    if (bytesRead < 12 || !signatures[extension]?.(header)) {
      throw Object.assign(new Error('Le fichier ne correspond pas a une image valide.'), { statusCode: 400 });
    }
  } catch (error) {
    await handle.close();
    await removeQuietly(file.path);
    throw error;
  }
  await handle.close();
  if (extension === '.jpg') {
    await writeFile(file.path, stripJpegMetadata(await readFile(file.path)));
  }
  return file.filename;
};

/** Supprime les photos en attente abandonnees (appel opportuniste a chaque envoi). */
export const purgeStalePendingPhotos = async () => {
  const now = Date.now();
  for (const name of await readdir(pendingDirectory).catch(() => [])) {
    const filePath = path.join(pendingDirectory, name);
    const info = await stat(filePath).catch(() => null);
    if (info && now - info.mtimeMs > PENDING_TTL_MS) await removeQuietly(filePath);
  }
};

/** Deplace une photo en attente vers les photos de commandes ; renvoie la cle stockee en base. */
export const claimPendingPhoto = async (photoId) => {
  if (!PHOTO_ID_PATTERN.test(String(photoId))) {
    throw Object.assign(new Error('Photo de repere invalide.'), { statusCode: 400 });
  }
  try {
    await rename(path.join(pendingDirectory, photoId), path.join(landmarksDirectory, photoId));
  } catch (error) {
    if (error.code === 'ENOENT') throw Object.assign(new Error('Photo de repere introuvable ou expiree : envoyez-la a nouveau.'), { statusCode: 400 });
    throw error;
  }
  return `landmarks/${photoId}`;
};

/** Chemin disque d'une cle stockee (null si la cle est invalide). */
export const resolveLandmarkPhoto = (storageKey) => {
  const fileName = String(storageKey || '').replace(/^landmarks\//, '');
  return PHOTO_ID_PATTERN.test(fileName) ? path.join(landmarksDirectory, fileName) : null;
};

/** Suppression d'une photo de commande (commande annulee a la creation, etc.). */
export const deleteLandmarkPhoto = async (storageKey) => {
  const filePath = resolveLandmarkPhoto(storageKey);
  if (filePath) await removeQuietly(filePath);
};
