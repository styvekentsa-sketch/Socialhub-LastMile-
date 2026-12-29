// Constantes du choix du point de livraison (partagees par le formulaire de commande et le selecteur).

// Centres des quartiers desservis (identiques au serveur : publicController DISTRICTS)
export const DISTRICT_CENTERS = {
  Akwa: [4.0483, 9.7043],
  Bonamoussadi: [4.0908, 9.7468],
  Ndogbong: [4.0644, 9.7418],
  Bonapriso: [4.0285, 9.6931],
  Deido: [4.0676, 9.7067],
}

// Zone desservie (meme controle cote serveur : utils/deliveryLandmark.js)
export const SERVICE_AREA = { minLat: 3.85, maxLat: 4.25, minLng: 9.55, maxLng: 9.95 }
export const isInServiceArea = ([lat, lng]) => lat >= SERVICE_AREA.minLat && lat <= SERVICE_AREA.maxLat && lng >= SERVICE_AREA.minLng && lng <= SERVICE_AREA.maxLng

// Longueur minimale du repere visuel (meme regle cote serveur)
export const LANDMARK_MIN_LENGTH = 8
