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
    const stored = localStorage.getItem('bioblock_ler_codes_v1');
    if (stored) {
      set({ lerCodes: JSON.parse(stored) });
    } else {
      localStorage.setItem('bioblock_ler_codes_v1', JSON.stringify(DEFAULT_LER_CODES));
      set({ lerCodes: DEFAULT_LER_CODES });
    }
  },

  addLerCode: (lerCode: LerCodeInfo) => {
    const current = get().lerCodes;
    const updated = [lerCode, ...current];
    localStorage.setItem('bioblock_ler_codes_v1', JSON.stringify(updated));
    set({ lerCodes: updated });
  },

  removeLerCode: (uniqueId: string) => {
    const current = get().lerCodes;
    const updated = current.filter(l => {
      const id = `${l.code}-${l.client || ''}-${l.description}`;
      return id !== uniqueId;
    });
    localStorage.setItem('bioblock_ler_codes_v1', JSON.stringify(updated));
    set({ lerCodes: updated });
  }
}));
