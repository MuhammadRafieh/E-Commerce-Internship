import api from './api'

export const productService = {
  getAll: (params) => api.get('/products', { params }),
  getById: (id) => api.get(`/products/${id}`),
  getRecommendations: (id) => api.get(`/products/${id}/recommendations`),
  getReviews: (id) => api.get(`/products/${id}/reviews`),
  submitReview: (id, data) => api.post(`/products/${id}/reviews`, data),
  create: (data) => api.post('/products', data),
  update: (id, data) => api.put(`/products/${id}`, data),
  delete: (id) => api.delete(`/products/${id}`),
}
