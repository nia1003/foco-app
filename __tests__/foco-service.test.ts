import { completeSession, getFocusTrackingReadModel } from '@/services/focoService';
import type { SessionPayload } from '@/types';
import { getCurrentSession, supabase } from '@/lib/supabase';

jest.mock('@/lib/supabase', () => ({
  clearLocalSupabaseSession: jest.fn(() => Promise.resolve()),
  getCurrentSession: jest.fn(() => Promise.resolve({ access_token: 'access-token' })),
  supabase: {
    functions: { invoke: jest.fn() },
    from: jest.fn(),
  },
}));

const payload: SessionPayload = {
  user_id: 'user-1',
  pet_id: 'pet-1',
  task_id: null,
  planned_duration: 1500,
  actual_duration: 10,
  pause_count: 0,
  pause_total_sec: 0,
  left_app_count: 0,
  left_app_total_sec: 0,
  completed: false,
  early_stop: false,
  started_at: '2026-05-29T00:00:00.000Z',
  events: [],
  completion_percent: 100,
};

describe('completeSession', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            session_id: 'session-1',
            pet_id: 'pet-1',
            xp_gained: 1,
            new_xp: 101,
            new_level: 2,
            level_up: false,
            focus_type: 'steadiness',
            xp_next_level: 250,
            quality_score: 85,
            ended_at: '2026-05-29T00:01:00.000Z',
          }),
      } as Response),
    );
  });

  it('accepts valid backend-owned scoring responses', async () => {
    const result = await completeSession(payload);

    expect(getCurrentSession).toHaveBeenCalledTimes(1);
    expect(result.quality_score).toBe(85);
  });

  it('rejects reward results for a different pet', async () => {
    jest.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          session_id: 'session-1',
          pet_id: 'pet-2',
          xp_gained: 10,
          new_xp: 110,
          new_level: 2,
          level_up: false,
          focus_type: 'steadiness',
          xp_next_level: 250,
          quality_score: 85,
          ended_at: '2026-05-29T00:01:00.000Z',
        }),
    } as Response);

    await expect(completeSession(payload)).rejects.toThrow('different companion');
  });

  it('rejects invalid reward data before the reward screen can use it', async () => {
    jest.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          session_id: 'session-1',
          pet_id: 'pet-1',
          xp_gained: 0,
          new_xp: 100,
          new_level: 2,
          level_up: false,
          focus_type: 'steadiness',
          xp_next_level: 250,
          quality_score: 85,
          ended_at: '2026-05-29T00:01:00.000Z',
        }),
    } as Response);

    await expect(completeSession(payload)).rejects.toThrow('reward data was invalid');
  });

  it('rejects invalid backend score data instead of recalculating it on the client', async () => {
    jest.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          session_id: 'session-1',
          pet_id: 'pet-1',
          xp_gained: 10,
          new_xp: 110,
          new_level: 2,
          level_up: false,
          focus_type: 'steadiness',
          xp_next_level: 250,
          quality_score: 101,
          ended_at: '2026-05-29T00:01:00.000Z',
        }),
    } as Response);

    await expect(completeSession(payload)).rejects.toThrow('score data was invalid');
  });

  it('reloads saved-session quality_score when the Edge Function response omits it', async () => {
    jest.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          session_id: 'session-1',
          pet_id: 'pet-1',
          xp_gained: 10,
          new_xp: 110,
          new_level: 2,
          level_up: false,
          focus_type: 'steadiness',
          xp_next_level: 250,
          ended_at: '2026-05-29T00:01:00.000Z',
        }),
    } as Response);

    const single = jest.fn(() => Promise.resolve({
      data: { quality_score: 85 },
      error: null,
    }));
    const eqUser = jest.fn(() => ({ single }));
    const eqId = jest.fn(() => ({ eq: eqUser }));
    const select = jest.fn(() => ({ eq: eqId }));
    jest.mocked(supabase.from).mockReturnValueOnce({ select } as any);

    const result = await completeSession(payload);

    expect(supabase.from).toHaveBeenCalledWith('sessions');
    expect(select).toHaveBeenCalledWith('quality_score');
    expect(eqId).toHaveBeenCalledWith('id', 'session-1');
    expect(eqUser).toHaveBeenCalledWith('user_id', 'user-1');
    expect(result.quality_score).toBe(85);
  });

  it('reads Phase 2 tracking fields for dashboard aggregation', async () => {
    const limit = jest.fn(() => Promise.resolve({
      data: [
        {
          id: 'session-1',
          planned_duration: 1500,
          actual_duration: 1500,
          pause_count: 1,
          pause_total_sec: 30,
          left_app_count: 0,
          left_app_total_sec: 0,
          completed: true,
          quality_score: 85,
          completion_percent: 100,
          distraction_reasons: ['phone'],
          ended_at: '2026-06-02T00:00:00.000Z',
        },
      ],
      error: null,
    }));
    const order = jest.fn(() => ({ limit }));
    const eq = jest.fn(() => ({ order }));
    const select = jest.fn(() => ({ eq }));
    jest.mocked(supabase.from).mockReturnValueOnce({ select } as any);

    const model = await getFocusTrackingReadModel('user-1', 10);

    expect(supabase.from).toHaveBeenCalledWith('sessions');
    expect(select).toHaveBeenCalledWith(expect.stringContaining('pause_total_sec'));
    expect(select).toHaveBeenCalledWith(expect.stringContaining('distraction_reasons'));
    expect(select).toHaveBeenCalledWith(expect.stringContaining('events'));
    expect(eq).toHaveBeenCalledWith('user_id', 'user-1');
    expect(order).toHaveBeenCalledWith('ended_at', { ascending: false });
    expect(limit).toHaveBeenCalledWith(10);
    expect(model.distraction_reason_stats).toEqual([{ reason: 'phone', count: 1 }]);
    expect(model.recommended_duration_min).toBe(25);
  });
});
