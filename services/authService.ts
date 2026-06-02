// ─────────────────────────────────────────────
// Auth Service — Supabase Auth 封裝
// ─────────────────────────────────────────────
import { getCurrentSession, supabase } from '@/lib/supabase';

export const authService = {
  /**
   * 註冊：建立 Supabase auth user。
   * name 會傳進 raw_user_meta_data，Trigger 自動建 public.users + pets。
   */
  signup: async (email: string, password: string, name: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name } },
    });
    if (error) throw error;
    return data;
  },

  /**
   * 登入：Email + Password。
   * 成功後 authStore.onAuthStateChange 自動更新狀態。
   */
  login: async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
    return data;
  },

  /**
   * 發送 OTP 驗證碼到 email（新用戶註冊用）
   */
  sendOtp: async (email: string) => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true },
    });
    if (error) throw error;
  },

  /**
   * 驗證 OTP 碼
   */
  verifyOtp: async (email: string, token: string) => {
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: 'email',
    });
    if (error) throw error;
    if (!data.session) throw new Error('Auth session missing after verification. Please resend the code and try again.');
    return data;
  },

  /**
   * OTP 註冊後補齊 profile。
   * Auth metadata 驅動前端顯示；public.users 是 session / stats 相關資料的 FK root。
   */
  completeProfile: async (name: string, password: string) => {
    const trimmedName = name.trim();
    const session = await getCurrentSession();
    if (!session) throw new Error('Auth session missing. Please verify your email again before setting up your profile.');

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError) throw userError;
    if (!user) throw new Error('Not signed in');

    const { data, error } = await supabase.auth.updateUser({
      password,
      data: { name: trimmedName },
    });
    if (error) throw error;

    const { error: profileError } = await supabase
      .from('users')
      .upsert(
        { id: user.id, email: user.email, name: trimmedName },
        { onConflict: 'id' },
      );
    if (profileError) throw profileError;

    return data;
  },

  /** 登出 */
  logout: async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },
};
