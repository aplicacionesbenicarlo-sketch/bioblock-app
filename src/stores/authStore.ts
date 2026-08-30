import { create } from 'zustand';

export interface UserProfile {
  id: string;
  email: string;
  role: 'admin' | 'gerente' | 'conductor';
  name: string;
}

// Usuarios de prueba iniciales
const INITIAL_USERS: UserProfile[] = [
  { id: '1', email: 'admin@bioblock.com', role: 'admin', name: 'JOSUNE' },
  { id: '5', email: 'josune_movil@bioblock.com', role: 'admin', name: 'JOSUNE (Modo Móvil)' },
  { id: '2', email: 'ismael@bioblock.com', role: 'conductor', name: 'ISMAEL' },
  { id: '3', email: 'javier@bioblock.com', role: 'conductor', name: 'XAVI' },
  { id: '4', email: 'jesus@bioblock.com', role: 'conductor', name: 'JESUS' }
];

interface AuthState {
  user: UserProfile | null;
  profile: UserProfile | null;
  isLoading: boolean;
  users: UserProfile[];
  signIn: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  initialize: () => Promise<void>;
  addUser: (user: UserProfile) => void;
  removeUser: (id: string) => void;
  updateUser: (id: string, updates: Partial<UserProfile>) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  profile: null,
  isLoading: true,
  users: INITIAL_USERS,
  
  signIn: async (email, password) => {
    await new Promise(r => setTimeout(r, 500));
    
    // Find in dynamic users list
    const user = get().users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (user) {
      localStorage.setItem('bioblock_user_v3', JSON.stringify(user));
      set({ user, profile: user });
      return true;
    }
    return false;
  },

  initialize: async () => {
    set({ isLoading: true });
    try {
      const storedUser = localStorage.getItem('bioblock_user_v3');
      if (storedUser) {
        const user = JSON.parse(storedUser);
        set({ user, profile: user });
      }
      const storedUsers = localStorage.getItem('bioblock_user_v3s_list');
      if (storedUsers) {
        const parsed = JSON.parse(storedUsers) as UserProfile[];
        // Merge missing default users and update names of existing ones
        const merged = [...parsed];
        INITIAL_USERS.forEach(initU => {
          const existingUser = merged.find(u => u.email === initU.email);
          if (!existingUser) {
            merged.push(initU);
          } else {
            // Update name of default users if changed
            existingUser.name = initU.name;
          }
        });
        localStorage.setItem('bioblock_user_v3s_list', JSON.stringify(merged));
        set({ users: merged });
      } else {
        localStorage.setItem('bioblock_user_v3s_list', JSON.stringify(INITIAL_USERS));
        set({ users: INITIAL_USERS });
      }
    } catch (error) {
      console.error('Error initializing auth:', error);
    } finally {
      set({ isLoading: false });
    }
  },

  signOut: async () => {
    localStorage.removeItem('bioblock_user_v3');
    set({ user: null, profile: null });
  },

  addUser: (user: UserProfile) => {
    const updatedUsers = [...get().users, user];
    localStorage.setItem('bioblock_user_v3s_list', JSON.stringify(updatedUsers));
    set({ users: updatedUsers });
  },

  removeUser: (id: string) => {
    const updatedUsers = get().users.filter(u => u.id !== id);
    localStorage.setItem('bioblock_user_v3s_list', JSON.stringify(updatedUsers));
    set({ users: updatedUsers });
  },

  updateUser: (id: string, updates: Partial<UserProfile>) => {
    const updatedUsers = get().users.map(u => u.id === id ? { ...u, ...updates } : u);
    localStorage.setItem('bioblock_user_v3s_list', JSON.stringify(updatedUsers));
    set({ users: updatedUsers });
  }
}));
