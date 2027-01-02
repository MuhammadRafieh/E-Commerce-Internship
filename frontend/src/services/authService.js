import api from './api'

export const authService = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  register: (data) => api.post('/auth/register', data),
  requestRegistrationOtp: (data) => api.post('/auth/register/request-otp', data),
  verifyRegistrationOtp: (data) => api.post('/auth/register/verify-otp', data),
  getNeonConfig: () => api.get('/auth/neon/config'),
  exchangeNeonToken: (token) => api.post('/auth/neon/exchange', { token }),
  exchangeNeonVerifier: (verifier) => api.post('/auth/neon/exchange', { verifier }),
  logout: () => api.post('/auth/logout'),
  getProfile: () => api.get('/auth/profile'),
  updateProfile: (data) => api.put('/auth/profile', data),
  changePassword: (data) => api.put('/auth/password', data),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (token, password) => api.post(`/auth/reset-password/${token}`, { password }),
}
