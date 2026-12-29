// Contenu des pages legales du portail (/privacy-policy et /terms), en francais et en anglais.
//
// IMPORTANT : ces textes decrivent le fonctionnement REEL de l'application (donnees stockees, chiffrement,
// paiement, suppression de compte). Toute evolution technique doit etre repercutee ici, et le texte
// doit etre relu par un juriste avant une mise en production commerciale.
//
// Format des blocs : { p: 'texte' } paragraphe ; { ul: ['...'] } liste ; { table: { head: [], rows: [[]] } }.
// Liens internes dans le texte : [libelle](/chemin).

export const LEGAL_UPDATED_AT = '2026-12-10' // identique a TERMS_VERSION cote serveur (src/config/legal.js)

// Contact du responsable de traitement : a definir dans .env (VITE_LEGAL_CONTACT_EMAIL)
export const LEGAL_CONTACT_EMAIL = import.meta.env.VITE_LEGAL_CONTACT_EMAIL || ''

const privacyFr = {
  title: 'Politique de confidentialité',
  intro: 'Last-Mile est une marketplace et un service de livraison du dernier kilomètre à Douala. Cette politique explique quelles données nous traitons, pourquoi, combien de temps et comment exercer vos droits. Elle s’appuie sur la loi n° 2010/012 du 21 décembre 2010 relative à la cybersécurité et à la cybercriminalité au Cameroun, la loi n° 2024/017 du 23 décembre 2024 relative à la protection des données à caractère personnel, et sur les principes du Règlement général sur la protection des données (RGPD, UE 2016/679) que nous appliquons comme standard international.',
  sections: [
    {
      id: 'responsable',
      title: 'Responsable du traitement',
      blocks: [
        { p: 'Le responsable du traitement est l’exploitant de la plateforme Last-Mile, établi à Douala (Cameroun). Les coordonnées de contact figurent à la section « Vos droits ».' },
      ],
    },
    {
      id: 'donnees',
      title: 'Données collectées',
      blocks: [
        { p: 'Nous ne collectons que les données nécessaires à la commande, au paiement et à la livraison.' },
        {
          table: {
            head: ['Personne concernée', 'Données', 'Origine'],
            rows: [
              ['Acheteur (sans compte)', 'Nom, numéro de téléphone, e-mail (facultatif), quartier de livraison, point GPS exact s’il est fourni, repère visuel (ex. « portail noir après la boulangerie ») et photo facultative du repère, contenu et montant de la commande, statut et référence du paiement, code secret de remise', 'Formulaire de commande'],
              ['Acheteur ayant laissé un avis', 'Prénom et initiale du nom (publiés), note et commentaire ; le code de suivi sert uniquement à vérifier l’achat', 'Formulaire d’avis'],
              ['Vendeur', 'Nom, e-mail, téléphone, mot de passe (haché), photo de profil, informations de la boutique, adresse de retrait ou d’entrepôt, comptes de réseaux sociaux connectés, date d’acceptation des conditions, dates de connexion', 'Inscription et Paramètres'],
              ['Livreur', 'Nom, e-mail, téléphone, mot de passe (haché), photo de profil, dernière position GPS transmise pendant le service (avec précision, cap et vitesse), historique des statuts de livraison, date d’acceptation des conditions, dates de connexion', 'Inscription et application livreur'],
              ['Tout visiteur', 'Préférences et données d’achat enregistrées dans le navigateur, selon votre choix de consentement (voir « Stockage local »)', 'Navigateur'],
            ],
          },
        },
        { p: 'Nous ne collectons jamais les numéros de carte bancaire : le paiement par carte est saisi directement chez notre prestataire de paiement.' },
      ],
    },
    {
      id: 'finalites',
      title: 'Utilisation des données',
      blocks: [
        { p: 'Vos données servent strictement à l’acheminement du dernier kilomètre et au fonctionnement de la marketplace :' },
        {
          ul: [
            'enregistrer et préparer la commande, puis la remettre au livreur assigné ;',
            'guider le livreur jusqu’au point de livraison et permettre le suivi en temps réel ;',
            'encaisser le paiement Mobile Money ou carte et en confirmer le résultat ;',
            'fournir un code de suivi : la page de suivi publique n’affiche que le statut, les dates et le nom de la boutique, jamais votre nom, votre adresse ou la position du livreur ;',
            'vérifier qu’un avis provient bien d’un client livré ;',
            'sécuriser les comptes (connexion, sessions, prévention des abus).',
          ],
        },
        { p: 'Aucune donnée n’est vendue ni utilisée pour de la publicité ciblée. Les notifications d’activité envoyées sur les canaux de la plateforme (WhatsApp, Telegram, SMS) ne contiennent aucune donnée personnelle de client.' },
        {
          table: {
            head: ['Finalité', 'Fondement'],
            rows: [
              ['Commande, paiement, livraison, suivi', 'Exécution du contrat'],
              ['Conservation des commandes et des pièces comptables', 'Obligation légale'],
              ['Sécurité des comptes et prévention de la fraude', 'Intérêt légitime'],
              ['Préférences et données d’achat dans le navigateur', 'Consentement'],
            ],
          },
        },
      ],
    },
    {
      id: 'destinataires',
      title: 'Destinataires et prestataires',
      blocks: [
        {
          ul: [
            'Le vendeur reçoit les informations de la commande qui le concernent.',
            'Le livreur assigné reçoit le nom, le téléphone, le point de livraison, le repère visuel et sa photo éventuelle, uniquement pour la course concernée ; il ne reçoit jamais le code secret de remise, que seul l’acheteur connaît.',
            'Si l’envoi par SMS est activé, votre numéro et votre code de remise sont transmis à notre passerelle SMS pour vous l’envoyer.',
            'Les opérateurs de paiement (Orange Money, MTN Mobile Money, et Flutterwave pour la carte) reçoivent les données nécessaires à la transaction.',
            'Les cartes affichées utilisent les tuiles OpenStreetMap : votre adresse IP est transmise à leurs serveurs lors de l’affichage.',
            'Les réseaux sociaux connectés par un vendeur (WhatsApp, Telegram, Facebook, Instagram, LinkedIn) reçoivent uniquement les fiches produits qu’il choisit de publier.',
          ],
        },
        { p: 'Certains de ces prestataires peuvent traiter des données hors du Cameroun ; nous limitons ce qui leur est transmis au strict nécessaire.' },
      ],
    },
    {
      id: 'securite',
      title: 'Sécurité',
      blocks: [
        {
          ul: [
            'Mots de passe stockés uniquement sous forme hachée (bcrypt) ; changement soumis au mot de passe actuel.',
            'Jetons d’accès aux réseaux sociaux des vendeurs chiffrés en AES-256-GCM, jamais renvoyés en clair par l’API ni affichés dans l’interface.',
            'Sessions limitées à 24 heures et révocables à tout moment (« Déconnecter toutes les autres sessions », changement de mot de passe).',
            'Accès aux données cloisonné par rôle (administrateur, vendeur, livreur) et limitation du nombre de requêtes sur les points sensibles.',
            'L’adresse de retrait des vendeurs et les coordonnées des clients ne sont jamais publiées sur la marketplace.',
            'Les photos de repère sont stockées hors de tout dossier public, servies uniquement à la boutique, au livreur assigné et à l’administrateur, et débarrassées de leurs métadonnées de localisation (EXIF) à l’envoi.',
          ],
        },
      ],
    },
    {
      id: 'conservation',
      title: 'Durée de conservation',
      blocks: [
        {
          table: {
            head: ['Données', 'Durée'],
            rows: [
              ['Compte vendeur ou livreur', 'Tant que le compte est actif ; anonymisation immédiate à la suppression du compte'],
              ['Position GPS du livreur', 'Seule la dernière position est conservée, remplacée à chaque mise à jour et effacée à la suppression du compte'],
              ['Jetons de réseaux sociaux du vendeur', 'Jusqu’à leur retrait par le vendeur ou la suppression du compte'],
              ['Commandes, montants et historique de livraison', 'Durée requise par les obligations comptables (jusqu’à 10 ans, Acte uniforme OHADA relatif au droit comptable)'],
              ['Repère visuel, point GPS et photo du repère', 'Conservés avec la commande ; une photo envoyée mais non utilisée pour une commande est supprimée sous 24 heures'],
              ['Données enregistrées dans votre navigateur', 'Jusqu’à ce que vous les effaciez (bouton « Effacer mes données locales ») ou retiriez votre consentement'],
            ],
          },
        },
      ],
    },
    {
      id: 'stockage-local',
      title: 'Stockage local et cookies',
      blocks: [
        { p: 'La marketplace n’utilise ni cookie publicitaire ni outil de mesure d’audience. Elle enregistre certaines informations dans votre navigateur (localStorage), selon votre choix :' },
        {
          table: {
            head: ['Catégorie', 'Contenu', 'Choix'],
            rows: [
              ['Nécessaire', 'Votre choix de consentement, la langue de l’application et, si vous êtes connecté, votre session', 'Toujours actif'],
              ['Préférences', 'Thème clair ou sombre, devise d’affichage, quartier de livraison par défaut', 'Facultatif'],
              ['Achats', 'Panier, favoris, comparateur, historique de recherche', 'Facultatif'],
            ],
          },
        },
        { p: 'Sans consentement, ces fonctions restent utilisables pendant votre visite mais ne sont pas mémorisées. Vous pouvez modifier votre choix à tout moment depuis l’icône Préférences de l’en-tête.' },
      ],
    },
    {
      id: 'droits',
      title: 'Vos droits',
      blocks: [
        { p: 'Vous disposez d’un droit d’accès, de rectification, d’opposition et de suppression de vos données.' },
        {
          ul: [
            'Vendeurs et livreurs : vos informations se consultent et se corrigent dans Paramètres ; la suppression du compte est disponible dans Paramètres > Sécurité. Le compte est alors désactivé et vos données personnelles anonymisées ; les commandes passées sont conservées sans vos coordonnées pour l’intégrité comptable.',
            'Acheteurs : pour toute demande relative à une commande, contactez-nous en indiquant votre code de suivi.',
            'Visiteurs : le bouton « Effacer mes données locales » vide immédiatement les données enregistrées dans votre navigateur.',
          ],
        },
        { contact: true },
        { p: 'Vous pouvez également saisir l’autorité de protection des données personnelles compétente au Cameroun.' },
      ],
    },
    {
      id: 'modifications',
      title: 'Modifications',
      blocks: [
        { p: 'Cette politique peut évoluer avec le service. La date de mise à jour figure en haut de page ; les vendeurs et livreurs sont invités à accepter la nouvelle version en cas de changement substantiel. Consultez aussi nos [conditions générales](/terms).' },
      ],
    },
  ],
}

const privacyEn = {
  title: 'Privacy policy',
  intro: 'Last-Mile is a marketplace and last-mile delivery service in Douala. This policy explains which data we process, why, for how long and how to exercise your rights. It relies on Cameroon Law No. 2010/012 of 21 December 2010 on cybersecurity and cybercrime, Law No. 2024/017 of 23 December 2024 on personal data protection, and on the principles of the General Data Protection Regulation (GDPR, EU 2016/679), which we apply as an international standard.',
  sections: [
    { id: 'responsable', title: 'Data controller', blocks: [{ p: 'The data controller is the operator of the Last-Mile platform, based in Douala (Cameroon). Contact details are given in the “Your rights” section.' }] },
    {
      id: 'donnees',
      title: 'Data we collect',
      blocks: [
        { p: 'We only collect the data needed for ordering, payment and delivery.' },
        {
          table: {
            head: ['Person', 'Data', 'Source'],
            rows: [
              ['Buyer (no account)', 'Name, phone number, e-mail (optional), delivery area, exact GPS point if provided, visual landmark (e.g. “black gate after the bakery”) and optional landmark photo, order content and amount, payment status and reference, secret delivery code', 'Checkout form'],
              ['Buyer leaving a review', 'First name and last-name initial (published), rating and comment; the tracking code is only used to verify the purchase', 'Review form'],
              ['Seller', 'Name, e-mail, phone, password (hashed), profile photo, shop details, pickup or warehouse address, connected social accounts, terms acceptance date, sign-in dates', 'Sign-up and Settings'],
              ['Driver', 'Name, e-mail, phone, password (hashed), profile photo, last GPS position sent while on duty (with accuracy, heading and speed), delivery status history, terms acceptance date, sign-in dates', 'Sign-up and driver app'],
              ['Any visitor', 'Preferences and shopping data saved in the browser, according to your consent choice (see “Local storage”)', 'Browser'],
            ],
          },
        },
        { p: 'We never collect card numbers: card payments are entered directly with our payment provider.' },
      ],
    },
    {
      id: 'finalites',
      title: 'How we use data',
      blocks: [
        { p: 'Your data is used strictly for last-mile delivery and for running the marketplace:' },
        {
          ul: [
            'record and prepare the order, then hand it to the assigned driver;',
            'guide the driver to the delivery point and provide real-time tracking;',
            'collect the Mobile Money or card payment and confirm its result;',
            'provide a tracking code: the public tracking page only shows the status, dates and shop name, never your name, address or the driver’s position;',
            'check that a review comes from a delivered customer;',
            'secure accounts (sign-in, sessions, abuse prevention).',
          ],
        },
        { p: 'No data is sold or used for targeted advertising. Activity notifications sent on the platform channels (WhatsApp, Telegram, SMS) contain no customer personal data.' },
        {
          table: {
            head: ['Purpose', 'Legal basis'],
            rows: [
              ['Order, payment, delivery, tracking', 'Performance of the contract'],
              ['Keeping orders and accounting records', 'Legal obligation'],
              ['Account security and fraud prevention', 'Legitimate interest'],
              ['Preferences and shopping data in the browser', 'Consent'],
            ],
          },
        },
      ],
    },
    {
      id: 'destinataires',
      title: 'Recipients and providers',
      blocks: [
        {
          ul: [
            'The seller receives the order details that concern them.',
            'The assigned driver receives the name, phone number, delivery point, visual landmark and its optional photo, only for that delivery; they never receive the secret delivery code, which only the buyer knows.',
            'If SMS delivery is enabled, your phone number and delivery code are sent to our SMS gateway to deliver it to you.',
            'Payment operators (Orange Money, MTN Mobile Money, and Flutterwave for cards) receive the data required for the transaction.',
            'Maps use OpenStreetMap tiles: your IP address is sent to their servers when maps are displayed.',
            'Social networks connected by a seller (WhatsApp, Telegram, Facebook, Instagram, LinkedIn) only receive the product listings the seller chooses to publish.',
          ],
        },
        { p: 'Some providers may process data outside Cameroon; we limit what they receive to the strict minimum.' },
      ],
    },
    {
      id: 'securite',
      title: 'Security',
      blocks: [
        {
          ul: [
            'Passwords are only stored hashed (bcrypt); changing one requires the current password.',
            'Sellers’ social network access tokens are encrypted with AES-256-GCM and never returned in clear by the API nor shown in the interface.',
            'Sessions last 24 hours and can be revoked at any time (“Sign out all other sessions”, password change).',
            'Data access is separated by role (administrator, seller, driver) and sensitive endpoints are rate-limited.',
            'Sellers’ pickup addresses and customers’ contact details are never published on the marketplace.',
            'Landmark photos are stored outside any public folder, served only to the shop, the assigned driver and the administrator, and stripped of their location metadata (EXIF) on upload.',
          ],
        },
      ],
    },
    {
      id: 'conservation',
      title: 'Retention',
      blocks: [
        {
          table: {
            head: ['Data', 'Retention'],
            rows: [
              ['Seller or driver account', 'While the account is active; anonymized immediately when the account is deleted'],
              ['Driver GPS position', 'Only the latest position is kept, replaced at each update and erased when the account is deleted'],
              ['Seller social network tokens', 'Until the seller removes them or deletes the account'],
              ['Orders, amounts and delivery history', 'As long as accounting obligations require (up to 10 years, OHADA Uniform Act on accounting)'],
              ['Visual landmark, GPS point and landmark photo', 'Kept with the order; a photo uploaded but not used for an order is deleted within 24 hours'],
              ['Data saved in your browser', 'Until you erase it (“Clear my local data”) or withdraw your consent'],
            ],
          },
        },
      ],
    },
    {
      id: 'stockage-local',
      title: 'Local storage and cookies',
      blocks: [
        { p: 'The marketplace uses no advertising cookies and no audience measurement tool. It saves some information in your browser (localStorage), according to your choice:' },
        {
          table: {
            head: ['Category', 'Content', 'Choice'],
            rows: [
              ['Necessary', 'Your consent choice, the application language and, if you are signed in, your session', 'Always on'],
              ['Preferences', 'Light or dark theme, display currency, default delivery area', 'Optional'],
              ['Shopping', 'Cart, wishlist, comparison, search history', 'Optional'],
            ],
          },
        },
        { p: 'Without consent, these features still work during your visit but are not remembered. You can change your choice at any time from the Preferences icon in the header.' },
      ],
    },
    {
      id: 'droits',
      title: 'Your rights',
      blocks: [
        { p: 'You have the right to access, correct, object to and erase your data.' },
        {
          ul: [
            'Sellers and drivers: review and correct your information in Settings; account deletion is available in Settings > Security. The account is then deactivated and your personal data anonymized; past orders are kept without your contact details for accounting integrity.',
            'Buyers: for any request about an order, contact us with your tracking code.',
            'Visitors: the “Clear my local data” button immediately empties the data saved in your browser.',
          ],
        },
        { contact: true },
        { p: 'You may also refer to the competent personal data protection authority in Cameroon.' },
      ],
    },
    { id: 'modifications', title: 'Changes', blocks: [{ p: 'This policy may change with the service. The update date is shown at the top of the page; sellers and drivers are asked to accept the new version after a substantial change. See also our [terms and conditions](/terms).' }] },
  ],
}

const termsFr = {
  title: 'Conditions générales d’utilisation et de vente',
  intro: 'Les présentes conditions encadrent l’utilisation de la marketplace Last-Mile et des services de livraison associés, par les acheteurs, les vendeurs et les livreurs. Elles s’inscrivent dans le cadre de la loi n° 2010/021 du 21 décembre 2010 régissant le commerce électronique au Cameroun et de la loi-cadre n° 2011/012 du 6 mai 2011 portant protection du consommateur.',
  sections: [
    {
      id: 'definitions',
      title: 'Définitions',
      blocks: [
        {
          ul: [
            'Plateforme : le site et les applications Last-Mile (marketplace publique et espaces privés).',
            'Acheteur : toute personne qui passe commande, avec ou sans compte.',
            'Vendeur : commerçant inscrit qui propose ses produits sur la marketplace.',
            'Livreur : prestataire inscrit qui effectue les livraisons du dernier kilomètre.',
            'Administrateur : l’équipe Last-Mile qui exploite et modère la plateforme.',
          ],
        },
      ],
    },
    {
      id: 'comptes',
      title: 'Accès et comptes',
      blocks: [
        { p: 'La consultation de la marketplace et la commande sont libres, sans compte. Les vendeurs et livreurs créent un compte et acceptent les présentes conditions ainsi que la [politique de confidentialité](/privacy-policy) ; la date et la version acceptées sont enregistrées.' },
        { p: 'Chaque titulaire est responsable de la confidentialité de son mot de passe et de l’exactitude de ses informations. L’administrateur peut suspendre un compte en cas de manquement grave aux présentes conditions. Le titulaire peut supprimer son compte à tout moment depuis ses paramètres.' },
      ],
    },
    {
      id: 'marketplace',
      title: 'Règles de la marketplace',
      blocks: [
        {
          ul: [
            'Les produits proposés doivent être licites, disponibles et décrits avec exactitude (photos, prix en francs CFA, caractéristiques).',
            'Sont interdits : les contrefaçons, produits dangereux ou réglementés sans autorisation, et tout contenu trompeur ou illicite.',
            'Les avis clients sont réservés aux acheteurs dont la commande contenant le produit a été livrée ; seul le prénom et l’initiale du nom sont publiés. L’administrateur peut retirer un avis abusif.',
            'L’administrateur peut retirer un produit ou une boutique ne respectant pas ces règles.',
          ],
        },
      ],
    },
    {
      id: 'vendeurs',
      title: 'Vendeurs et badge « Boutique vérifiée »',
      blocks: [
        { p: 'Le badge « Boutique vérifiée » est attribué par l’administrateur après contrôle de l’identité du vendeur. Il ne constitue pas une garantie sur chaque produit.' },
        {
          ul: [
            'Le vendeur est seul responsable de ses produits, de leur conformité et des informations publiées.',
            'Il maintient son stock à jour, prépare les commandes payées et les remet au livreur à l’adresse de retrait déclarée.',
            'Il traite les réclamations et les retours conformément à la réglementation applicable.',
            'Il peut mettre sa boutique en pause : les produits restent visibles mais aucune nouvelle commande n’est acceptée.',
            'S’il connecte ses réseaux sociaux, il garantit disposer des droits nécessaires sur les contenus publiés.',
          ],
        },
      ],
    },
    {
      id: 'paiement',
      title: 'Commande et paiement',
      blocks: [
        { p: 'La commande est passée auprès d’une boutique, au prix affiché en francs CFA au moment du paiement ; le prix et le stock sont vérifiés à cet instant.' },
        {
          ul: [
            'Le paiement s’effectue par Orange Money, MTN Mobile Money ou carte bancaire (via Flutterwave). Il est encaissé au moment de la commande, par l’intermédiaire de l’opérateur choisi.',
            'La commande est confirmée dès que l’opérateur valide le paiement ; un code de suivi (format LM-XXXX-XXXX) est alors attribué.',
            'Un paiement refusé ou expiré n’entraîne aucune commande.',
            'Les prix affichés dans une autre devise que le franc CFA sont indicatifs : le paiement est toujours réalisé en francs CFA.',
          ],
        },
        { p: 'Protection Acheteur (paiement séquestre) : le montant payé est bloqué par Last-Mile et n’est versé au vendeur qu’après la remise du colis, prouvée par le code secret à 6 chiffres que l’acheteur reçoit après paiement et qu’il communique au livreur uniquement au moment de la remise en main propre.' },
        {
          ul: [
            'Code secret : affiché dans le récapitulatif de commande et sur le lien de suivi privé de l’acheteur ; il n’est jamais communiqué au vendeur ni au livreur.',
            'Le livreur dispose de 3 essais ; au-delà, la validation est bloquée et ne peut être débloquée que par l’administrateur.',
            'Code valide : la commande est livrée et les fonds deviennent disponibles pour le vendeur.',
            'Livraison en échec ou commande annulée : les fonds bloqués ne sont pas versés au vendeur et sont restitués à l’acheteur.',
            'Le versement des fonds disponibles sur le compte Mobile Money du vendeur est effectué séparément par Last-Mile.',
          ],
        },
      ],
    },
    {
      id: 'livraison',
      title: 'Livraison',
      blocks: [
        { p: 'La livraison est assurée par les livreurs Last-Mile dans les quartiers desservis de Douala (Akwa, Bonamoussadi, Ndogbong, Bonapriso, Deido). Les délais annoncés sont indicatifs. L’acheteur suit sa commande avec son code de suivi.' },
        { p: 'En cas d’échec de livraison (destinataire injoignable, adresse erronée), la commande passe au statut « échec » et l’acheteur est invité à contacter la boutique.' },
      ],
    },
    {
      id: 'livreurs',
      title: 'Engagements des livreurs',
      blocks: [
        {
          ul: [
            'Accepter et exécuter les courses avec soin, sans ouvrir ni altérer les colis.',
            'Partager sa position GPS pendant le service, pour le guidage et le suivi ; seule la dernière position est conservée.',
            'Mettre à jour le statut de chaque livraison (collecte, en livraison, livrée, échec) au moment où il change.',
            'Utiliser les coordonnées des clients uniquement pour la course concernée.',
          ],
        },
      ],
    },
    {
      id: 'acheteurs',
      title: 'Engagements des acheteurs',
      blocks: [
        {
          ul: [
            'Fournir un nom, un numéro de téléphone et un point de livraison exacts.',
            'Être joignable et disponible au moment de la livraison.',
            'Publier des avis sincères, fondés sur une commande réellement livrée.',
          ],
        },
      ],
    },
    {
      id: 'responsabilite',
      title: 'Responsabilité',
      blocks: [
        { p: 'Last-Mile agit en intermédiaire technique entre acheteurs, vendeurs et livreurs. La vente est conclue entre l’acheteur et le vendeur. Last-Mile met en œuvre des moyens raisonnables pour assurer la disponibilité et la sécurité du service, sans pouvoir garantir une absence totale d’interruption. Aucune partie n’est responsable d’un manquement dû à un cas de force majeure.' },
      ],
    },
    {
      id: 'donnees',
      title: 'Données personnelles',
      blocks: [{ p: 'Le traitement des données est décrit dans la [politique de confidentialité](/privacy-policy).' }],
    },
    {
      id: 'droit',
      title: 'Modification et droit applicable',
      blocks: [
        { p: 'Ces conditions peuvent être modifiées ; la date de mise à jour figure en haut de page et les vendeurs et livreurs sont invités à accepter toute nouvelle version substantielle. Les présentes conditions sont régies par le droit camerounais. À défaut d’accord amiable, tout litige relève des juridictions compétentes de Douala.' },
        { contact: true },
      ],
    },
  ],
}

const termsEn = {
  title: 'Terms of use and sale',
  intro: 'These terms govern the use of the Last-Mile marketplace and related delivery services by buyers, sellers and drivers. They fall within the framework of Cameroon Law No. 2010/021 of 21 December 2010 on electronic commerce and Framework Law No. 2011/012 of 6 May 2011 on consumer protection.',
  sections: [
    {
      id: 'definitions',
      title: 'Definitions',
      blocks: [
        {
          ul: [
            'Platform: the Last-Mile website and applications (public marketplace and private workspaces).',
            'Buyer: anyone who places an order, with or without an account.',
            'Seller: a registered merchant offering products on the marketplace.',
            'Driver: a registered provider performing last-mile deliveries.',
            'Administrator: the Last-Mile team operating and moderating the platform.',
          ],
        },
      ],
    },
    {
      id: 'comptes',
      title: 'Access and accounts',
      blocks: [
        { p: 'Browsing the marketplace and ordering are open to all, without an account. Sellers and drivers create an account and accept these terms and the [privacy policy](/privacy-policy); the accepted date and version are recorded.' },
        { p: 'Each account holder is responsible for keeping their password confidential and their information accurate. The administrator may suspend an account in case of serious breach of these terms. Holders may delete their account at any time from their settings.' },
      ],
    },
    {
      id: 'marketplace',
      title: 'Marketplace rules',
      blocks: [
        {
          ul: [
            'Products must be lawful, available and accurately described (photos, price in CFA francs, features).',
            'Prohibited: counterfeits, dangerous or regulated products without authorization, and any misleading or unlawful content.',
            'Reviews are reserved for buyers whose order containing the product was delivered; only the first name and last-name initial are published. The administrator may remove abusive reviews.',
            'The administrator may remove a product or shop that breaks these rules.',
          ],
        },
      ],
    },
    {
      id: 'vendeurs',
      title: 'Sellers and the “Verified shop” badge',
      blocks: [
        { p: 'The “Verified shop” badge is granted by the administrator after checking the seller’s identity. It is not a guarantee on each product.' },
        {
          ul: [
            'The seller is solely responsible for their products, their compliance and the information published.',
            'They keep stock up to date, prepare paid orders and hand them to the driver at the declared pickup address.',
            'They handle complaints and returns in accordance with applicable regulations.',
            'They may pause their shop: products stay visible but no new order is accepted.',
            'If they connect social networks, they warrant holding the necessary rights to the published content.',
          ],
        },
      ],
    },
    {
      id: 'paiement',
      title: 'Ordering and payment',
      blocks: [
        { p: 'Orders are placed with a shop, at the price shown in CFA francs at payment time; price and stock are checked at that moment.' },
        {
          ul: [
            'Payment is made by Orange Money, MTN Mobile Money or bank card (via Flutterwave). It is collected when the order is placed, through the chosen operator.',
            'The order is confirmed as soon as the operator validates the payment; a tracking code (format LM-XXXX-XXXX) is then assigned.',
            'A declined or expired payment creates no order.',
            'Prices shown in a currency other than the CFA franc are indicative: payment is always made in CFA francs.',
          ],
        },
        { p: 'Buyer Protection (escrow payment): the amount paid is held by Last-Mile and only paid to the seller after the parcel is handed over, proven by the 6-digit secret code the buyer receives after payment and gives to the driver only at the in-person handover.' },
        {
          ul: [
            'Secret code: shown in the order summary and on the buyer’s private tracking link; it is never given to the seller or the driver.',
            'The driver has 3 attempts; beyond that, validation is locked and can only be unlocked by the administrator.',
            'Valid code: the order is delivered and the funds become available to the seller.',
            'Failed delivery or cancelled order: the held funds are not paid to the seller and are returned to the buyer.',
            'Available funds are paid out to the seller’s Mobile Money account separately by Last-Mile.',
          ],
        },
      ],
    },
    {
      id: 'livraison',
      title: 'Delivery',
      blocks: [
        { p: 'Delivery is performed by Last-Mile drivers in the served areas of Douala (Akwa, Bonamoussadi, Ndogbong, Bonapriso, Deido). Announced lead times are indicative. Buyers follow their order with their tracking code.' },
        { p: 'If delivery fails (recipient unreachable, wrong address), the order is set to “failed” and the buyer is invited to contact the shop.' },
      ],
    },
    {
      id: 'livreurs',
      title: 'Driver commitments',
      blocks: [
        {
          ul: [
            'Accept and carry out deliveries with care, without opening or altering parcels.',
            'Share their GPS position while on duty, for guidance and tracking; only the latest position is kept.',
            'Update each delivery status (pickup, in transit, delivered, failed) when it changes.',
            'Use customers’ contact details only for the delivery concerned.',
          ],
        },
      ],
    },
    {
      id: 'acheteurs',
      title: 'Buyer commitments',
      blocks: [
        {
          ul: [
            'Provide an accurate name, phone number and delivery point.',
            'Be reachable and available at delivery time.',
            'Post honest reviews, based on an order actually delivered.',
          ],
        },
      ],
    },
    {
      id: 'responsabilite',
      title: 'Liability',
      blocks: [{ p: 'Last-Mile acts as a technical intermediary between buyers, sellers and drivers. The sale is concluded between the buyer and the seller. Last-Mile takes reasonable measures to keep the service available and secure, without guaranteeing it will never be interrupted. No party is liable for a failure caused by force majeure.' }],
    },
    { id: 'donnees', title: 'Personal data', blocks: [{ p: 'Data processing is described in the [privacy policy](/privacy-policy).' }] },
    {
      id: 'droit',
      title: 'Changes and governing law',
      blocks: [
        { p: 'These terms may change; the update date is shown at the top of the page and sellers and drivers are asked to accept any substantially new version. These terms are governed by Cameroonian law. Failing an amicable settlement, any dispute falls under the competent courts of Douala.' },
        { contact: true },
      ],
    },
  ],
}

export const LEGAL_DOCUMENTS = {
  privacy: { fr: privacyFr, en: privacyEn },
  terms: { fr: termsFr, en: termsEn },
}
