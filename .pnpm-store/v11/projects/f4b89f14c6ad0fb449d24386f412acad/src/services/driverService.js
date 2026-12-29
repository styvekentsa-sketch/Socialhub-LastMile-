import api from './api.js'

const driverService = {
  async updateCurrentLocation(position) {
    const response = await api.put('/api/drivers/location', position)
    return response.data
  },

  /** Remise validee par le code PIN du client : livraison + liberation des fonds du sequestre. */
  async confirmDeliveryPin(orderId, pin) {
    const response = await api.post(`/api/deliveries/${orderId}/confirm-pin`, { pin })
    return response.data
  },

  async getAvailableDrivers() {
    const response = await api.get('/api/drivers/available')
    return response.data
  },
}

export default driverService
