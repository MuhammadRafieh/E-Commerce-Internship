import api from './api'

export const adminService = {
  getSalesAnalytics: () => api.get('/admin/sales-analytics'),
  getUsers: () => api.get('/admin/users'),
  createAdmin: (data) => api.post('/admin/admins', data),
  updateUserRole: (id, role) => api.patch(`/admin/users/${id}/role`, { role }),
  getApprovals: () => api.get('/admin/approvals'),
  approveRequest: (id) => api.post(`/admin/approvals/${id}/approve`),
  rejectRequest: (id) => api.post(`/admin/approvals/${id}/reject`),
  getCoupons: () => api.get('/coupons'),
  createCoupon: (data) => api.post('/coupons', data),
  updateCoupon: (id, data) => api.put(`/coupons/${id}`, data),
  toggleCoupon: (id) => api.patch(`/coupons/${id}/toggle`),
  deleteCoupon: (id) => api.delete(`/coupons/${id}`),
}
