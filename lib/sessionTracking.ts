import type { SessionEvent, SessionPayload, TimerSnapshot } from '@/types';

const EVENT_TYPES = new Set<SessionEvent['type']>([
  'pause',
  'resume',
  'left_app',
  'returned',
]);

export interface SessionTrackingLocalStats {
  planned_duration: number;
  actual_duration: number;
  pause_count: number;
  pause_total_sec: number;
  left_app_count: number;
  left_app_total_sec: number;
  completed: boolean;
  early_stop: boolean;
  started_at: string;
  events: SessionEvent[];
  old_xp: number;
  task_title?: string;
}

export interface SessionTrackingContract {
  payload: SessionPayload;
  localStats: SessionTrackingLocalStats;
  defaultCompletion: number;
}

interface BuildSessionTrackingContractOptions {
  snapshot: TimerSnapshot;
  userId: string | null | undefined;
  petId: string;
  oldXp: number;
  earlyStop: boolean;
  taskTitle?: string | null;
  now?: number;
}

function roundNonNegative(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

function sanitizeEvents(events: SessionEvent[]): SessionEvent[] {
  return events
    .filter((event) => EVENT_TYPES.has(event.type) && Number.isFinite(event.at))
    .map((event) => ({
      type: event.type,
      at: Math.round(event.at),
    }));
}

export function buildSessionTrackingContract({
  snapshot,
  userId,
  petId,
  oldXp,
  earlyStop,
  taskTitle,
  now = Date.now(),
}: BuildSessionTrackingContractOptions): SessionTrackingContract {
  const plannedDuration = Math.max(1, roundNonNegative(snapshot.plannedDuration));
  const pauseTotalSec = roundNonNegative(snapshot.pauseTotalSec);
  const leftAppTotalSec = roundNonNegative(snapshot.leftAppTotalSec);
  const elapsedSec = (now - snapshot.startedAt) / 1000;
  const actualDuration = Math.max(
    Math.round(elapsedSec - pauseTotalSec - leftAppTotalSec),
    0,
  );
  const completed = actualDuration >= plannedDuration * 0.9;
  const effectiveEarlyStop = earlyStop && !completed;
  const startedAt = new Date(snapshot.startedAt).toISOString();
  const events = sanitizeEvents(snapshot.events);

  const payload: SessionPayload = {
    user_id: userId ?? 'unknown',
    pet_id: petId,
    task_id: snapshot.taskId?.trim() ? snapshot.taskId.trim() : null,
    planned_duration: plannedDuration,
    actual_duration: actualDuration,
    pause_count: roundNonNegative(snapshot.pauseCount),
    pause_total_sec: pauseTotalSec,
    left_app_count: roundNonNegative(snapshot.leftAppCount),
    left_app_total_sec: leftAppTotalSec,
    completed,
    early_stop: effectiveEarlyStop,
    started_at: startedAt,
    events,
  };

  const durationRatio = Math.min(actualDuration / plannedDuration, 1);
  const defaultCompletion = effectiveEarlyStop ? Math.round(durationRatio * 100) : 100;

  return {
    payload,
    localStats: {
      planned_duration: plannedDuration,
      actual_duration: actualDuration,
      pause_count: payload.pause_count,
      pause_total_sec: pauseTotalSec,
      left_app_count: payload.left_app_count,
      left_app_total_sec: leftAppTotalSec,
      completed,
      early_stop: effectiveEarlyStop,
      started_at: startedAt,
      events,
      old_xp: oldXp,
      ...(taskTitle ? { task_title: taskTitle } : {}),
    },
    defaultCompletion,
  };
}
