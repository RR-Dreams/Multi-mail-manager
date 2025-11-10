import axios from 'axios';

// Backend API base URL
// Use a local relative URL in development so Vite can proxy requests (avoids CORS).
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? '/api' : 'https://mail.medamoove.live/api/v1');

// Create axios instance with default config
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // Send cookies with requests
});

// Request interceptor to add auth token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Handle unauthorized - redirect to login
      localStorage.removeItem('authToken');
      window.location.href = '/';
    }
    return Promise.reject(error);
  }
);

// API endpoints
export const authAPI = {
  // For mailbox connect (Google OAuth) - fetch auth URL
  getGoogleAuthUrl: () => apiClient.get('/google/auth-url'),

  // OTP / Phone verification - try common paths used by different API versions.
  requestOtp: async (payload: { phone_number: string }) => {
    const paths = ['/auth/otp/request', '/phone/request-verification', '/auth/phone/request'];
    let lastErr: any = null;
    for (const p of paths) {
      try {
        return await apiClient.post(p, payload);
      } catch (err: any) {
        lastErr = err;
        if (err?.response?.status === 404) continue;
        throw err;
      }
    }
    throw lastErr;
  },
  verifyOtp: async (payload: { phone_number: string; code: string }) => {
    const paths = ['/auth/otp/verify', '/phone/verify', '/auth/phone/verify'];
    let lastErr: any = null;
    for (const p of paths) {
      try {
        return await apiClient.post(p, payload);
      } catch (err: any) {
        lastErr = err;
        if (err?.response?.status === 404) continue;
        throw err;
      }
    }
    throw lastErr;
  },
  // Token refresh (if exposed)
  refreshToken: () => apiClient.post('/auth/refresh'),
  // User/session (OpenAPI: GET /api/v1/users/me)
  getCurrentUser: () => apiClient.get('/users/me'),
  logout: () => apiClient.post('/auth/logout'),
};

export const emailAPI = {
  // List filtered emails (paginated)
  listFilteredEmails: (params?: { page?: number; page_size?: number; filter_id?: number; is_read?: boolean; is_archived?: boolean }) =>
    apiClient.get('/emails', { params }),
  // Filtered email operations
  getFilteredEmail: (id: string | number) => apiClient.get(`/emails/${id}`),
  updateFilteredEmail: (id: string | number, data: Record<string, any>) => apiClient.patch(`/emails/${id}`, data),
  markEmailRead: (id: string | number) => apiClient.post(`/emails/${id}/mark-read`),
  archiveEmail: (id: string | number) => apiClient.post(`/emails/${id}/archive`),
  // Legacy/general email helpers (kept for compatibility)
  getEmails: (params?: { page?: number; limit?: number; filter?: string; search?: string }) => apiClient.get('/emails', { params }),
  getEmailById: (id: string) => apiClient.get(`/emails/${id}`),
  deleteEmail: (id: string) => apiClient.delete(`/emails/${id}`),
  markAsRead: (id: string) => apiClient.patch(`/emails/${id}/read`),
  starEmail: (id: string) => apiClient.patch(`/emails/${id}/star`),
};

export const accountAPI = {
  // Google OAuth URL (client gets URL then opens it)
  getGoogleAuthUrl: () => apiClient.get('/google/auth-url'),
  // Callback (if needed)
  googleCallback: (params?: Record<string, any>) => apiClient.get('/google/callback', { params }),
  // Connected emails (list)
  getConnectedEmails: () => apiClient.get('/google/connected-emails'),
  // Disconnect an account
  disconnectEmail: (email_id: string | number) => apiClient.delete(`/google/connected-emails/${email_id}`),
};

export const gmailAPI = {
  // GET /gmail/emails/all
  getAllInboxEmails: (params?: { max_results?: number; query?: string; use_cache?: boolean }) =>
    apiClient.get('/gmail/emails/all', { params }),
  // GET /gmail/emails/inbox/{connected_email_id}
  getInboxEmails: (connected_email_id: string | number, params?: { max_results?: number; page_token?: string; query?: string; use_cache?: boolean }) =>
    apiClient.get(`/gmail/emails/inbox/${connected_email_id}`, { params }),
  // GET /gmail/emails/inbox/{connected_email_id}/message/{message_id}
  getMessageById: (connected_email_id: string | number, message_id: string, params?: { format?: string; use_cache?: boolean }) =>
    apiClient.get(`/gmail/emails/inbox/${connected_email_id}/message/${message_id}`, { params }),
  // POST /gmail/emails/cache/clear
  clearCache: (connected_email_id?: string | number) => apiClient.post('/gmail/emails/cache/clear', null, { params: { connected_email_id } }),
};

export const filterAPI = {
  // List filters
  getFilters: (params?: Record<string, any>) => apiClient.get('/filters', { params }),
  // Get single filter by id
  getFilter: (id: string | number) => apiClient.get(`/filters/${id}`),
  // Create a new filter. Server expects a shape like { name, filter_type, conditions, action_type, priority? }
  createFilter: (data: Record<string, any>) => apiClient.post('/filters', data),
  // Update existing filter
  updateFilter: (id: string | number, data: Record<string, any>) => apiClient.patch(`/filters/${id}`, data),
  // Delete filter
  deleteFilter: (id: string | number) => apiClient.delete(`/filters/${id}`),
};

export const notificationAPI = {
  getNotifications: () => apiClient.get('/notifications'),
  updateSettings: (data: { whatsappNumber?: string; enabled?: boolean }) =>
    apiClient.patch('/notifications/settings', data),
};

// User stats (dashboard metrics)
export const usersAPI = {
  // GET /users/me/stats returns dashboard counters
  getMeStats: () => apiClient.get('/users/me/stats'),
};
