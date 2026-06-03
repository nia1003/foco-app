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
});
