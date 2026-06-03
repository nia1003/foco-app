import {
  buildFocusPersonality,
  type FocusPersonalitySessionInput,
} from '@/lib/focusPersonality';

function session(
  id: string,
  overrides: Partial<FocusPersonalitySessionInput> = {},
): FocusPersonalitySessionInput {
  return {
    id,
    planned_duration: 1500,
    actual_duration: 1500,
    pause_count: 0,
    pause_total_sec: 0,
    left_app_count: 0,
    left_app_total_sec: 0,
    completed: true,
    quality_score: 88,
    completion_percent: 100,
    mood_score: 4,
    distraction_reasons: [],
    ended_at: `2026-06-${String(Number(id.replace('s', ''))).padStart(2, '0')}T00:00:00.000Z`,
    ...overrides,
  };
}

describe('buildFocusPersonality', () => {
  it('returns low confidence and an initial observation when there are fewer than 3 sessions', () => {
    const result = buildFocusPersonality([
      session('s1', { quality_score: 80 }),
      session('s2', { quality_score: 85 }),
    ]);

    expect(result.confidence).toBe('low');
    expect(result.sessionCount).toBe(2);
    expect(result.recentSessionCount).toBe(2);
    expect(result.riskSignals).toContain('資料少於 3 次，先視為初步觀察');
    expect(result.recommendation).toContain('先累積更多專注紀錄');
  });

  it('produces bounded type scores and aggregate explanation fields without React or Supabase', () => {
    const result = buildFocusPersonality([
      session('s1', { quality_score: 84, completion_percent: 95, left_app_count: 1, left_app_total_sec: 120 }),
      session('s2', { quality_score: 88, completion_percent: 100, left_app_count: 1, left_app_total_sec: 120 }),
      session('s3', { quality_score: 90, completion_percent: 100, left_app_count: 1, left_app_total_sec: 120 }),
      session('s4', { quality_score: 86, completion_percent: 95, left_app_count: 1, left_app_total_sec: 120 }),
      session('s5', { quality_score: 89, completion_percent: 100, left_app_count: 1, left_app_total_sec: 120 }),
      session('s6', { quality_score: 87, completion_percent: 95, left_app_count: 1, left_app_total_sec: 120 }),
      session('s7', { quality_score: 91, completion_percent: 100, left_app_count: 1, left_app_total_sec: 120 }),
      session('s8', { quality_score: 88, completion_percent: 100, left_app_count: 1, left_app_total_sec: 120 }),
    ]);

    expect(result.dominantType).toBe('conscientiousness');
    expect(result.confidence).toBe('medium');
    expect(Object.values(result.typeScores).every((score) => score >= 0 && score <= 100)).toBe(true);
    expect(result.typeScoreList).toHaveLength(4);
    expect(result.reasonChips.length).toBeGreaterThan(0);
    expect(result.recommendation).toContain('完成節奏');
  });

  it('does not let one newest extreme session flip the dominant personality', () => {
    const result = buildFocusPersonality([
      session('s1', {
        ended_at: '2026-06-08T00:00:00.000Z',
        completed: false,
        actual_duration: 600,
        quality_score: 25,
        completion_percent: 30,
        pause_count: 8,
        pause_total_sec: 900,
        left_app_count: 8,
        left_app_total_sec: 900,
        distraction_reasons: ['phone', 'noise', 'chat'],
      }),
      session('s2', { ended_at: '2026-06-07T00:00:00.000Z', quality_score: 90 }),
      session('s3', { ended_at: '2026-06-06T00:00:00.000Z', quality_score: 89 }),
      session('s4', { ended_at: '2026-06-05T00:00:00.000Z', quality_score: 91 }),
      session('s5', { ended_at: '2026-06-04T00:00:00.000Z', quality_score: 88 }),
      session('s6', { ended_at: '2026-06-03T00:00:00.000Z', quality_score: 90 }),
    ]);

    expect(result.dominantType).toBe('steadiness');
    expect(result.riskSignals).toContain('中斷累計時間偏高');
  });

  it('can change dominant personality when the recent window consistently shifts', () => {
    const result = buildFocusPersonality([
      session('s16', {
        ended_at: '2026-06-16T00:00:00.000Z',
        quality_score: 72,
        completion_percent: 75,
        pause_count: 2,
        pause_total_sec: 180,
        left_app_count: 3,
        left_app_total_sec: 240,
        distraction_reasons: ['phone', 'chat', 'noise'],
      }),
      session('s15', {
        ended_at: '2026-06-15T00:00:00.000Z',
        quality_score: 74,
        completion_percent: 78,
        pause_count: 2,
        pause_total_sec: 160,
        left_app_count: 3,
        left_app_total_sec: 220,
        distraction_reasons: ['phone', 'chat'],
      }),
      session('s14', {
        ended_at: '2026-06-14T00:00:00.000Z',
        quality_score: 76,
        completion_percent: 80,
        pause_count: 2,
        pause_total_sec: 140,
        left_app_count: 2,
        left_app_total_sec: 200,
        distraction_reasons: ['phone', 'noise'],
      }),
      session('s13', {
        ended_at: '2026-06-13T00:00:00.000Z',
        quality_score: 73,
        completion_percent: 76,
        pause_count: 2,
        pause_total_sec: 150,
        left_app_count: 3,
        left_app_total_sec: 210,
        distraction_reasons: ['chat', 'noise'],
      }),
      session('s12', {
        ended_at: '2026-06-12T00:00:00.000Z',
        quality_score: 75,
        completion_percent: 79,
        pause_count: 2,
        pause_total_sec: 150,
        left_app_count: 2,
        left_app_total_sec: 210,
        distraction_reasons: ['phone', 'chat'],
      }),
      session('s11', {
        ended_at: '2026-06-11T00:00:00.000Z',
        quality_score: 77,
        completion_percent: 82,
        pause_count: 2,
        pause_total_sec: 130,
        left_app_count: 2,
        left_app_total_sec: 180,
        distraction_reasons: ['phone'],
      }),
      session('s10', {
        ended_at: '2026-06-10T00:00:00.000Z',
        quality_score: 74,
        completion_percent: 78,
        pause_count: 2,
        pause_total_sec: 140,
        left_app_count: 2,
        left_app_total_sec: 190,
        distraction_reasons: ['chat'],
      }),
      session('s9', {
        ended_at: '2026-06-09T00:00:00.000Z',
        quality_score: 76,
        completion_percent: 80,
        pause_count: 2,
        pause_total_sec: 140,
        left_app_count: 2,
        left_app_total_sec: 180,
        distraction_reasons: ['noise'],
      }),
      session('s8', { ended_at: '2026-06-08T00:00:00.000Z', quality_score: 90 }),
      session('s7', { ended_at: '2026-06-07T00:00:00.000Z', quality_score: 90 }),
      session('s6', { ended_at: '2026-06-06T00:00:00.000Z', quality_score: 90 }),
      session('s5', { ended_at: '2026-06-05T00:00:00.000Z', quality_score: 90 }),
    ]);

    expect(result.sessionCount).toBe(12);
    expect(result.recentSessionCount).toBe(8);
    expect(result.dominantType).toBe('dominance');
  });

  it('falls back safely when optional tracking fields are missing', () => {
    const result = buildFocusPersonality([
      { id: 'legacy-1', completed: true, focus_type_result: 'dominance' },
      { id: 'legacy-2', completed: false, focus_type_result: 'influence' },
      { id: 'legacy-3', completed: true, focus_type_result: 'steadiness' },
    ]);

    expect(result.confidence).toBe('low');
    expect(result.reasonChips.length).toBeGreaterThan(0);
    expect(Object.values(result.typeScores).every((score) => score >= 0 && score <= 100)).toBe(true);
  });

  it('does not let distraction reasons alone decide the personality', () => {
    const result = buildFocusPersonality([
      session('s1', { distraction_reasons: ['phone', 'noise', 'chat'] }),
      session('s2', { distraction_reasons: ['phone', 'noise', 'chat'] }),
      session('s3', { distraction_reasons: ['phone', 'noise', 'chat'] }),
      session('s4', { distraction_reasons: ['phone', 'noise', 'chat'] }),
      session('s5', { distraction_reasons: ['phone', 'noise', 'chat'] }),
      session('s6', { distraction_reasons: ['phone', 'noise', 'chat'] }),
      session('s7', { distraction_reasons: ['phone', 'noise', 'chat'] }),
      session('s8', { distraction_reasons: ['phone', 'noise', 'chat'] }),
    ]);

    expect(result.dominantType).not.toBe('influence');
    expect(result.reasonChips.length).toBeGreaterThan(0);
  });
});
