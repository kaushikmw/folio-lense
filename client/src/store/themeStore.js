import { create } from 'zustand';

const useThemeStore = create((set) => ({
  theme: localStorage.getItem('folio-theme') || 'default',
  setTheme: (theme) => {
    localStorage.setItem('folio-theme', theme);
    set({ theme });
    applyTheme(theme);
  },
}));

function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'binance') {
    root.classList.add('binance');
    root.setAttribute('data-theme', 'binance');
  } else {
    root.classList.remove('binance');
    root.removeAttribute('data-theme');
  }
}

// Initialize on page load
const initialTheme = localStorage.getItem('folio-theme') || 'default';
applyTheme(initialTheme);

export default useThemeStore;
