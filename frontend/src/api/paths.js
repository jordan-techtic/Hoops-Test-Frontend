export const API_PATHS = {
  health: '/health/',
  auth: {
    token: '/auth/token/',
    tokenRefresh: '/auth/token/refresh/',
    status: '/auth/status/',
  },
  tasks: {
    list: '/tasks/',
    detail: (id) => `/tasks/${id}/`,
  },
}