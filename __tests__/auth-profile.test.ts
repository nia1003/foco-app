import { authService } from '@/services/authService';
import { useAuthStore } from '@/stores/authStore';
import { supabase } from '@/lib/supabase';

const mockUpsert = jest.fn();

jest.mock('@/lib/supabase', () => ({
  clearLocalSupabaseSession: jest.fn(() => Promise.resolve()),
  getCurrentSession: jest.fn(() => Promise.resolve(null)),
  isStaleAuthSessionError: jest.fn(() => false),
  supabase: {
    auth: {
      getUser: jest.fn(),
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
