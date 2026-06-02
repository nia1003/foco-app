import {
  hasRequiredSessionFields,
  isMissingOptionalSessionColumnError,
  normalizeSessionRequest,
} from '../supabase/functions/session-complete/sessionContract';

describe('session-complete contract normalization', () => {
  it('falls back safely when old clients omit Phase 2 tracking fields', () => {
    const request = normalizeSessionRequest({
      user_id: ' user-1 ',
      pet_id: 'pet-1',
      planned_duration: 1500,
      actual_duration: 900,
      completed: false,
    });

    expect(hasRequiredSessionFields(request)).toBe(true);
    expect(request).toMatchObject({
      user_id: 'user-1',
      pet_id: 'pet-1',
      task_id: null,
      planned_duration: 1500,
      actual_duration: 900,
      pause_count: 0,
      pause_total_sec: 0,
      left_app_count: 0,
      left_app_total_sec: 0,
      completed: false,
      early_stop: false,
      started_at: null,
      events: [],
      distraction_reasons: [],
      completion_percent: null,
      mood_score: null,
    });
  });

  it('normalizes Phase 2 tracking payload shape before insert and scoring', () => {
    const request = normalizeSessionRequest({
      user_id: 'user-1',
      pet_id: 'pet-1',
      task_id: ' task-1 ',
      planned_duration: 1500.2,
      actual_duration: 1499.8,
      pause_count: 2.4,
      pause_total_sec: 30.6,
      left_app_count: 1.2,
      left_app_total_sec: 20.4,
      completed: false,
      early_stop: true,
      started_at: ' 2026-06-02T00:00:00.000Z ',
      events: [
        { type: 'pause', at: 1000.4 },
        { type: 'returned', at: 2000.6 },
        { type: 'invalid', at: 3000 },
        { type: 'left_app', at: 'bad' },
      ],
      distraction_reasons: [' phone ', '', 'noise', 1],
      completion_percent: 140,
      mood_score: 4.6,
    });

    expect(request).toMatchObject({
      task_id: 'task-1',
      planned_duration: 1500,
      actual_duration: 1500,
      pause_count: 2,
      pause_total_sec: 31,
      left_app_count: 1,
      left_app_total_sec: 20,
      completed: true,
      early_stop: false,
      started_at: '2026-06-02T00:00:00.000Z',
      events: [
        { type: 'pause', at: 1000 },
        { type: 'returned', at: 2001 },
      ],
      distraction_reasons: ['phone', 'noise'],
      completion_percent: 100,
      mood_score: 5,
    });
  });

  it('keeps missing required identifiers and durations invalid', () => {
    const request = normalizeSessionRequest({
      user_id: '',
      pet_id: 'pet-1',
      planned_duration: null,
      actual_duration: 300,
    });

    expect(hasRequiredSessionFields(request)).toBe(false);
  });

  it('detects optional tracking schema-cache errors for fallback insert', () => {
    expect(
      isMissingOptionalSessionColumnError({
        code: 'PGRST204',
        message: "Could not find the 'events' column of 'sessions' in the schema cache",
      }),
    ).toBe(true);

    expect(
      isMissingOptionalSessionColumnError({
        message: 'duplicate key value violates unique constraint',
      }),
    ).toBe(false);
  });
});
