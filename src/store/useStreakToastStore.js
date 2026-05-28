import { create } from "zustand";

export const useStreakToastStore = create((set) => ({
    toast: null,
    showStreakToast: (data) => set({ toast: data }),
    hideStreakToast: () => set({ toast: null }),
}));