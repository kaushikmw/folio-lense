import { create } from 'zustand';
import { fetchSnapshots } from '../api';

const useSnapshotStore = create((set) => ({
  snapshots: [],
  isLoading: false,
  error: null,

  fetchSnapshots: async () => {
    set({ isLoading: true, error: null });
    try {
      const res = await fetchSnapshots();
      set({ snapshots: res.data || [], isLoading: false });
    } catch (err) {
      set({ error: err.message, isLoading: false });
    }
  },

  clearSnapshots: () => set({ snapshots: [], error: null }),
}));

export default useSnapshotStore;
