import type { SessionEvent } from '@/types';

export interface FocusTrackingSessionInput {
  id: string;
  planned_duration?: number | null;
  actual_duration?: number | null;
  pause_count?: number | null;
  pause_total_sec?: number | null;
  left_app_count?: number | null;
  left_app_total_sec?: number | null;
  completed?: boolean | null;
  early_stop?: boolean | null;
  quality_score?: number | null;
  completion_percent?: number | null;
  mood_score?: number | null;
  distraction_reasons?: string[] | null;
  started_at?: string | null;
  ended_at?: string | null;
  events?: SessionEvent[] | null;
}

export interface DistractionReasonStat {
  reason: string;
  count: number;
}

export interface FocusDurationBucket {
  planned_duration_min: number;
  session_count: number;
  avg_completion_percent: number;
  avg_interruption_sec: number;
  avg_quality_score: number;
}

export interface FocusTrackingReadModel {
  session_count: number;
  avg_completion_percent: number;
  avg_quality_score: number;
  total_pause_sec: number;
  total_left_app_sec: number;
  total_pause_count: number;
  total_left_app_count: number;
  distraction_reason_stats: DistractionReasonStat[];
  duration_buckets: FocusDurationBucket[];
  recommended_duration_min: number | null;
}

function asNumber(value: number | null | undefined): number {
  return Number.isFinite(value) ? Number(value) : 0;
}

function average(values: number[]): number {
  if (!values.length) return 0;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function completionPercent(session: FocusTrackingSessionInput): number {
  if (typeof session.completion_percent === 'number') {
    return Math.max(0, Math.min(100, Math.round(session.completion_percent)));
  }

  const planned = asNumber(session.planned_duration);
  if (planned <= 0) return session.completed ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round((asNumber(session.actual_duration) / planned) * 100)));
}

export function buildFocusTrackingReadModel(
  sessions: FocusTrackingSessionInput[],
): FocusTrackingReadModel {
  const reasonCounts = new Map<string, number>();
  const buckets = new Map<number, FocusTrackingSessionInput[]>();

  for (const session of sessions) {
    for (const reason of session.distraction_reasons ?? []) {
      const key = reason.trim();
      if (!key) continue;
      reasonCounts.set(key, (reasonCounts.get(key) ?? 0) + 1);
    }

    const plannedDuration = asNumber(session.planned_duration);
    if (plannedDuration > 0) {
      const bucketMin = Math.round(plannedDuration / 60);
      const bucketSessions = buckets.get(bucketMin) ?? [];
      bucketSessions.push(session);
      buckets.set(bucketMin, bucketSessions);
    }
  }

  const durationBuckets = [...buckets.entries()]
    .map(([planned_duration_min, bucketSessions]) => {
      const interruptionValues = bucketSessions.map(
        (session) => asNumber(session.pause_total_sec) + asNumber(session.left_app_total_sec),
      );
      return {
        planned_duration_min,
        session_count: bucketSessions.length,
        avg_completion_percent: average(bucketSessions.map(completionPercent)),
        avg_interruption_sec: average(interruptionValues),
        avg_quality_score: average(bucketSessions.map((session) => asNumber(session.quality_score))),
      };
    })
    .sort((a, b) => b.avg_completion_percent - a.avg_completion_percent ||
      a.avg_interruption_sec - b.avg_interruption_sec ||
      b.session_count - a.session_count);

  return {
    session_count: sessions.length,
    avg_completion_percent: average(sessions.map(completionPercent)),
    avg_quality_score: average(sessions.map((session) => asNumber(session.quality_score))),
    total_pause_sec: sessions.reduce((sum, session) => sum + asNumber(session.pause_total_sec), 0),
    total_left_app_sec: sessions.reduce((sum, session) => sum + asNumber(session.left_app_total_sec), 0),
    total_pause_count: sessions.reduce((sum, session) => sum + asNumber(session.pause_count), 0),
    total_left_app_count: sessions.reduce((sum, session) => sum + asNumber(session.left_app_count), 0),
    distraction_reason_stats: [...reasonCounts.entries()]
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason)),
    duration_buckets: durationBuckets,
    recommended_duration_min: durationBuckets[0]?.planned_duration_min ?? null,
  };
}
