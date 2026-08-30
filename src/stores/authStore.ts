import { create } from 'zustand';
import { supabase } from '../lib/supabase';

export interface UserProfile {
  id: string;
  email: string;
  role: 'admin' | 'gerente' | 'conductor' | 'ADMIN' | 'OFFICE' | 'DRIVER';
  name: string;
}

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

async function buildProfile(authUser: { id: string; email?: string | null }): Promise<UserProfile> {
  const { data: profileData } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', authUser.id)
    .single();

  return {
    id: authUser.id,
    email: authUser.email || '',
    role: profileData?.role || 'DRIVER',
    name: profileData
      ? `${profileData.first_name || ''} ${profileData.last_name || ''}`.trim() || authUser.email?.split('@')[0] || 'Usuario'
      : authUser.email?.split('@')[0] || 'Usuario',
  };
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  profile: null,
  isLoading: true,
  users: [],

  signIn: async (email, password) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        console.error('Login error:', error.message);
        return false;
      }
      if (data.user) {
        const userProfile = await buildProfile(data.user);
        set({ user: userProfile, profile: userProfile });
        return true;
      }
      return false;
    } catch (err) {
      console.error('Unexpected login error:', err);
      return false;
    }
  },

  initialize: async () => {
    set({ isLoading: true });
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const userProfile = await buildProfile(session.user);
        set({ user: userProfile, profile: userProfile });
      }

      supabase.auth.onAuthStateChange(async (event, session) => {
        if (event === 'SIGNED_OUT') {
          set({ user: null, profile: null });
        } else if (event === 'SIGNED_IN' && session?.user) {
          const userProfile = await buildProfile(session.user);
          set({ user: userProfile, profile: userProfile });
        }
      });
    } catch (error) {
      console.error('Error initializing auth:', error);
    } finally {
      set({ isLoading: false });
    }
  },

  signOut: async () => {
    await supabase.auth.signOut();
    set({ user: null, profile: null });
  },

  addUser: (user: UserProfile) => {
    const updatedUsers = [...get().users, user];
    set({ users: updatedUsers });
  },

  removeUser: (id: string) => {
    const updatedUsers = get().users.filter(u => u.id !== id);
    set({ users: updatedUsers });
  },

  updateUser: (id: string, updates: Partial<UserProfile>) => {
    const updatedUsers = get().users.map(u => u.id === id ? { ...u, ...updates } : u);
    set({ users: updatedUsers });
  },
}));
