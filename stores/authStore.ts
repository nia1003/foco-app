// ─────────────────────────────────────────────
// Auth Store — Supabase session 管理
// 取代原本的 SecureStore JWT 版本
// ─────────────────────────────────────────────
import { create } from 'zustand';
import { resolveDisplayName } from '@/lib/displayName';
import { clearLocalSupabaseSession, getCurrentSession, isStaleAuthSessionError, supabase } from '@/lib/supabase';
import { ensureUserDisplayNameSynced } from '@/services/focoService';
import { usePetStore } from '@/stores/petStore';

let authStateSubscription: { unsubscribe: () => void } | null = null;

interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  userId: string | null;
  userEmail: string | null;
  userName: string | null;

  restoreSession: () => Promise<void>;
  updateProfile: (payload: { name?: string; avatarUrl?: string | null }) => Promise<{ error?: string }>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  isAuthenticated: false,
  isLoading: true,
  userId: null,
  userEmail: null,
  userName: null,

  restoreSession: async () => {
    try {
      const session = await getCurrentSession();

      const metaName = (session?.user.user_metadata?.name as string) ?? null;
      const email = session?.user.email ?? null;
      const resolvedName = session
        ? resolveDisplayName({ authName: metaName, email })
        : null;

      set({
        isAuthenticated: !!session,
        userId: session?.user.id ?? null,
        userEmail: email,
        userName: resolvedName,
        isLoading: false,
      });

      if (session?.user.id) {
        void ensureUserDisplayNameSynced(session.user.id, email, metaName);
      }

      // 監聽後續的登入 / 登出事件
      authStateSubscription?.unsubscribe();
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        // When the SDK can't refresh the token it emits TOKEN_REFRESHED or SIGNED_OUT with no session.
        // Clear the stale AsyncStorage entry so the error doesn't repeat on restart.
        if (!session && (event === 'SIGNED_OUT' || event === 'TOKEN_REFRESHED')) {
          clearLocalSupabaseSession().catch(() => {});
        }

        if (session) {
          const metaName = (session.user.user_metadata?.name as string) ?? null;
          const email = session.user.email ?? null;
          set({
            isAuthenticated: true,
            userId: session.user.id,
            userEmail: email,
            userName: resolveDisplayName({ authName: metaName, email }),
          });
          void ensureUserDisplayNameSynced(session.user.id, email, metaName);
        } else if (event === 'SIGNED_OUT' || event === 'TOKEN_REFRESHED') {
          // Only clear auth for definitive logout/refresh-failure events.
          // INITIAL_SESSION or USER_UPDATED with a null session are transient — ignore them
          // to prevent the login flash caused by a brief null-session event after sign-in.
          set({ isAuthenticated: false, userId: null, userEmail: null, userName: null });
          usePetStore.getState().reset();
        }
      });
      authStateSubscription = data.subscription;
    } catch (error) {
      if (isStaleAuthSessionError(error)) {
        await clearLocalSupabaseSession();
      }
      set({
        isAuthenticated: false,
        userId: null,
        userEmail: null,
        userName: null,
        isLoading: false,
      });
      usePetStore.getState().reset();
    }
  },

  updateProfile: async ({ name, avatarUrl }) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return { error: 'Not signed in' };

      const meta = { ...(user.user_metadata ?? {}) } as Record<string, unknown>;
      if (name !== undefined) meta.name = name.trim();
      if (avatarUrl !== undefined) {
        if (avatarUrl) meta.avatar_url = avatarUrl;
        else delete meta.avatar_url;
      }

      const { data, error } = await supabase.auth.updateUser({ data: meta });
      if (error) return { error: error.message };

      const profileRow: Record<string, unknown> = { id: user.id, email: user.email };
      if (name !== undefined) profileRow.name = name.trim();

      if (name !== undefined) {
        const { error: profileError } = await supabase
          .from('users')
          .upsert(profileRow, { onConflict: 'id' });
        if (profileError) return { error: profileError.message };
      }

      if (name === undefined) {
        set({
          userName: (data.user?.user_metadata?.name as string) ?? null,
        });
      } else {
        set({ userName: name.trim() });
      }
      return {};
    } catch {
      return { error: 'Update failed' };
    }
  },

  logout: async () => {
    await supabase.auth.signOut().catch(async (error) => {
      if (isStaleAuthSessionError(error)) {
        await clearLocalSupabaseSession();
        return;
      }
      throw error;
    });
    set({ isAuthenticated: false, userId: null, userEmail: null, userName: null });
    usePetStore.getState().reset();
  },
}));
