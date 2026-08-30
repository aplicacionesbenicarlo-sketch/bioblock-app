import { create } from 'zustand';
import { LER_CODES as DEFAULT_LER_CODES } from '../lib/masterData';
import type { LerCodeInfo } from '../lib/masterData';

interface LerState {
  lerCodes: LerCodeInfo[];
  initialize: () => void;
  addLerCode: (lerCode: LerCodeInfo) => void;
  removeLerCode: (uniqueId: string) => void;
}

export const useLerStore = create<LerState>((set, get) => ({
  lerCodes: DEFAULT_LER_CODES,
  
  initialize: () => {
    const stored = localStorage.getItem('biobloc_ler_codes_v2');
    if (stored) {
      set({ lerCodes: JSON.parse(stored) });
    } else {
      localStorage.setItem('biobloc_ler_codes_v2', JSON.stringify(DEFAULT_LER_CODES));
      set({ lerCodes: DEFAULT_LER_CODES });
    }
  },

  addLerCode: (lerCode: LerCodeInfo) => {
    const current = get().lerCodes;
    const updated = [lerCode, ...current];
    localStorage.setItem('biobloc_ler_codes_v2', JSON.stringify(updated));
    set({ lerCodes: updated });
  },

  removeLerCode: (uniqueId: string) => {
    const current = get().lerCodes;
    const updated = current.filter(l => {
      const id = `${l.code}-${l.client || ''}-${l.description}`;
      return id !== uniqueId;
    });
    localStorage.setItem('biobloc_ler_codes_v2', JSON.stringify(updated));
    set({ lerCodes: updated });
  }
}));
