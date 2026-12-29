import api from './api.js'

// Portefeuille du marchand : fonds en sequestre et solde disponible (GET /api/merchant/wallet)
const walletService = {
  async getWallet() {
    const response = await api.get('/api/merchant/wallet')
    return response.data
  },
}

export default walletService
