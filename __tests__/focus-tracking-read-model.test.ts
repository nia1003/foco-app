import { buildFocusTrackingReadModel } from '@/lib/focusTrackingReadModel';

describe('buildFocusTrackingReadModel', () => {
  it('aggregates distraction reasons, interruption totals, and duration buckets', () => {
    const model = buildFocusTrackingReadModel([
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
        distraction_reasons: ['phone', 'noise'],
      },
      {
        id: 'session-2',
        planned_duration: 1500,
        actual_duration: 1200,
        pause_count: 0,
        pause_total_sec: 0,
        left_app_count: 1,
        left_app_total_sec: 90,
        completed: false,
        quality_score: 70,
        completion_percent: 80,
        distraction_reasons: ['phone'],
      },
      {
        id: 'session-3',
        planned_duration: 2700,
        actual_duration: 1800,
        pause_count: 2,
        pause_total_sec: 120,
        left_app_count: 2,
        left_app_total_sec: 180,
        completed: false,
        quality_score: 55,
        completion_percent: 60,
        distraction_reasons: ['social'],
      },
    ]);

    expect(model).toMatchObject({
      session_count: 3,
      avg_completion_percent: 80,
      avg_quality_score: 70,
      total_pause_sec: 150,
      total_left_app_sec: 270,
      total_pause_count: 3,
      total_left_app_count: 3,
      recommended_duration_min: 25,
    });
    expect(model.distraction_reason_stats).toEqual([
      { reason: 'phone', count: 2 },
      { reason: 'noise', count: 1 },
      { reason: 'social', count: 1 },
    ]);
    expect(model.duration_buckets).toEqual([
      {
        planned_duration_min: 25,
        session_count: 2,
        avg_completion_percent: 90,
        avg_interruption_sec: 60,
        avg_quality_score: 78,
      },
      {
        planned_duration_min: 45,
        session_count: 1,
        avg_completion_percent: 60,
        avg_interruption_sec: 300,
        avg_quality_score: 55,
      },
    ]);
  });

  it('falls back to objective duration ratio when reflection completion is missing', () => {
    const model = buildFocusTrackingReadModel([
      {
        id: 'session-1',
        planned_duration: 1000,
        actual_duration: 500,
        completed: false,
      },
    ]);

    expect(model.avg_completion_percent).toBe(50);
    expect(model.distraction_reason_stats).toEqual([]);
    expect(model.recommended_duration_min).toBe(17);
  });
});
