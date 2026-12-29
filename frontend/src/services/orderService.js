import api from './api'

export const orderService = {
  create: (data) => api.post('/orders', data),
  getMyOrders: () => api.get('/orders/mine'),
  /* GET /orders is the admin list and answers with a paginated envelope
     ({ orders, page, pages, total }), not a bare array — callers must read
     `res.data.orders`. Query params mirror productService. */
  getAll: (params) => api.get('/orders', { params }),
  getById: (id) => api.get(`/orders/${id}`),
  getOrderIntegrity: (id) => api.get(`/orders/${id}/integrity`),
  getOrderWarranty: (id) => api.get(`/orders/${id}/warranty`),
  verifyWarrantyCode: (code) => api.get(`/orders/verify-warranty/${code}`),
  update: (id, data) => api.put(`/orders/${id}`, data),
  markAsPaid: (id) => api.put(`/orders/${id}/pay`),
}
