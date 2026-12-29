import { EscrowModel } from '../models/escrowModel.js';

// GET /api/merchant/wallet : fonds en sequestre, solde disponible et historique des mouvements
export const getMerchantWallet = async (req, res, next) => {
  try {
    const [wallet, transactions] = await Promise.all([
      EscrowModel.getWallet(req.user.id),
      EscrowModel.listTransactions(req.user.id, 20)
    ]);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ...wallet, currency: 'XAF', transactions });
  } catch (error) {
    return next(error);
  }
};
