import { authService } from '@/services/authService';
import { useAuthStore } from '@/stores/authStore';
import { getCurrentSession, supabase } from '@/lib/supabase';

const mockUpsert = jest.fn();

jest.mock('@/lib/supabase', () => ({
  clearLocalSupabaseSession: jest.fn(() => Promise.resolve()),
  getCurrentSession: jest.fn(() => Promise.resolve(null)),
  isStaleAuthSessionError: jest.fn(() => false),
  supabase: {
    auth: {
      getUser: jest.fn(),
      verifyOtp: jest.fn(),
      updateUser: jest.fn(),
      signOut: jest.fn(),
      onAuthStateChange: jest.fn(() => ({
        data: { subscription: { unsubscribe: jest.fn() } },
      })),
    },
    from: jest.fn(() => ({
      upsert: mockUpsert,
    })),
  },
}));

describe('auth profile flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(getCurrentSession).mockResolvedValue({
      access_token: 'access-token',
    } as any);
    jest.mocked(supabase.auth.getUser).mockResolvedValue({
      data: {
        user: {
          id: 'user-1',
          email: 'nia@example.com',
          user_metadata: { name: 'Old Name' },
        },
      },
      error: null,
    } as any);
    jest.mocked(supabase.auth.updateUser).mockResolvedValue({
      data: {
        user: {
          id: 'user-1',
          email: 'nia@example.com',
          user_metadata: { name: 'Nia' },
        },
      },
      error: null,
    } as any);
    mockUpsert.mockResolvedValue({ error: null });
    useAuthStore.setState({
      isAuthenticated: true,
      isLoading: false,
      userId: 'user-1',
      userEmail: 'nia@example.com',
      userName: 'Old Name',
    });
  });

  it('completes OTP profile setup in auth metadata and public users', async () => {
    await authService.completeProfile('  Nia  ', 'secret123');

    expect(supabase.auth.updateUser).toHaveBeenCalledWith({
      password: 'secret123',
      data: { name: 'Nia' },
    });
    expect(supabase.from).toHaveBeenCalledWith('users');
    expect(mockUpsert).toHaveBeenCalledWith(
      { id: 'user-1', email: 'nia@example.com', name: 'Nia' },
      { onConflict: 'id' },
    );
  });

  it('rejects OTP verification when Supabase does not return an auth session', async () => {
    jest.mocked(supabase.auth.verifyOtp).mockResolvedValueOnce({
      data: { user: { id: 'user-1' }, session: null },
      error: null,
    } as any);

    await expect(authService.verifyOtp('nia@example.com', '123456')).rejects.toThrow(
      'Auth session missing after verification',
    );
  });

  it('rejects profile setup before updateUser when the auth session is missing', async () => {
    jest.mocked(getCurrentSession).mockResolvedValueOnce(null);

    await expect(authService.completeProfile('Nia', 'secret123')).rejects.toThrow(
      'Auth session missing',
    );

    expect(supabase.auth.updateUser).not.toHaveBeenCalled();
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it('keeps settings name edits in sync with public users', async () => {
    const result = await useAuthStore.getState().updateProfile({ name: '  Nia  ' });

    expect(result).toEqual({});
    expect(supabase.auth.updateUser).toHaveBeenCalledWith({
      data: { name: 'Nia' },
    });
    expect(mockUpsert).toHaveBeenCalledWith(
      { id: 'user-1', email: 'nia@example.com', name: 'Nia' },
      { onConflict: 'id' },
    );
    expect(useAuthStore.getState().userName).toBe('Nia');
  });
});
