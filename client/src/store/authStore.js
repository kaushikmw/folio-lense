import { create } from 'zustand';
import { apiFetch } from '../api';

const useAuthStore = create((set) => ({
  token: localStorage.getItem('foliolens_token'),
  user: JSON.parse(localStorage.getItem('foliolens_user') || 'null'),
  isAuthenticated: !!localStorage.getItem('foliolens_token'),
  isLoading: false,
  error: null,



  googleLogin: async (credential) => {
    set({ isLoading: true, error: null });
    try {
      const res = await apiFetch('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({ credential }),
      });
      localStorage.setItem('foliolens_token', res.data.token);
      localStorage.setItem('foliolens_user', JSON.stringify(res.data.user));
      set({ token: res.data.token, user: res.data.user, isAuthenticated: true, isLoading: false });
      return true;
    } catch (err) {
      set({ error: err.message, isLoading: false });
      return false;
    }
  },

  logout: () => {
    localStorage.removeItem('foliolens_token');
    localStorage.removeItem('foliolens_user');
    set({ token: null, user: null, isAuthenticated: false });
  },

  clearError: () => set({ error: null }),
}));

export default useAuthStore;
