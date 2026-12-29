// Montant en francs CFA (XAF), sans decimales : « 103 000 FCFA »
export const formatAmount = (value, language) => new Intl.NumberFormat(language === 'fr' ? 'fr-FR' : 'en-US', {
  style: 'currency', currency: 'XAF', maximumFractionDigits: 0,
}).format(Number(value) || 0)
