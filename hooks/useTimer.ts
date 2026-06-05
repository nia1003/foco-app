// ─────────────────────────────────────────────
// useTimer — 計時器 FSM + AppState 背景同步
//            + FOCO 追蹤：pause_count / left_app_count 等
// 策略：timestamp-based（不依賴 setInterval 在背景存活）
// ─────────────────────────────────────────────
import { useState, useEffect, useRef, useCallback } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import type { TimerSnapshot, SessionEvent } from '@/types';

export type TimerPhase = 'detail' | 'timer' | 'reflection' | 'accomplished';

interface UseTimerOptions {
  durationSeconds?: number;
  onComplete?: () => void;
}

export function useTimer({
  durationSeconds = 25 * 60,
  onComplete,
}: UseTimerOptions = {}) {
  const [phase, setPhase] = useState<TimerPhase>('detail');
  const [secs, setSecs] = useState(durationSeconds);
  const [paused, setPaused] = useState(false);

  // ── Refs for background-safe timing ──────────
  const startedAtRef = useRef<number | null>(null);        // Date.now() when timer started/resumed
  const remainingAtPauseRef = useRef<number>(durationSeconds); // secs left when paused
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── FOCO tracking refs ────────────────────────
  const wallStartRef = useRef<number | null>(null);        // wall-clock start (unchanged across pauses)
  const plannedRef = useRef<number>(durationSeconds);
  const taskIdRef = useRef<string | null>(null);

  const pauseCountRef = useRef(0);
  const pauseTotalSecRef = useRef(0);
  const pauseStartRef = useRef<number | null>(null);

  const leftAppCountRef = useRef(0);
  const leftAppTotalSecRef = useRef(0);
  const leaveAppAtRef = useRef<number | null>(null);

  const eventsRef = useRef<SessionEvent[]>([]);

  // ── Previous AppState (to detect transitions correctly) ──
  // AppState.currentState is already updated to nextState when the handler fires,
  // so we must track the previous state ourselves.
  const prevAppStateRef = useRef<AppStateStatus>(AppState.currentState);
  // True only when the app actually entered background (screen lock / app switch).
  // Stays false for inactive-only transitions (control center, notification shade).
  const wentToBackgroundRef = useRef(false);

  // ── Helpers ───────────────────────────────────
  const stopInterval = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const startInterval = useCallback(() => {
    stopInterval();
    intervalRef.current = setInterval(() => {
      if (!startedAtRef.current) return;
      const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
      const remaining = Math.max(0, remainingAtPauseRef.current - elapsed);
      setSecs(remaining);
      if (remaining <= 0) {
        stopInterval();
        setPhase('reflection');
        onComplete?.();
      }
    }, 500); // 500ms poll for smooth display
  }, [stopInterval, onComplete]);

  // ── AppState listener ─────────────────────────
  useEffect(() => {
    const handler = (nextState: AppStateStatus) => {
      // IMPORTANT: AppState.currentState is already updated to nextState by the
      // time this handler fires, so we use our own ref for the previous state.
      const prev = prevAppStateRef.current;

      // active → inactive: might be control center / notification shade (iOS).
      // Record departure time but do NOT penalise yet — we don't know if the
      // user will go fully to background or just briefly obscure the app.
      if (
        prev === 'active' &&
        nextState === 'inactive' &&
        phase === 'timer' &&
        !paused
      ) {
        if (!leaveAppAtRef.current) leaveAppAtRef.current = Date.now();
        // wentToBackgroundRef stays false — no penalty until we confirm background
      }

      // → background: user truly left the app (screen locked or switched apps).
      if (
        (prev === 'active' || prev === 'inactive') &&
        nextState === 'background' &&
        phase === 'timer' &&
        !paused
      ) {
        const now = Date.now();
        if (!leaveAppAtRef.current) leaveAppAtRef.current = now;
        wentToBackgroundRef.current = true;
        eventsRef.current.push({ type: 'left_app', at: leaveAppAtRef.current });
      }

      // → active: returning from wherever
      if (
        prev.match(/inactive|background/) &&
        nextState === 'active' &&
        phase === 'timer' &&
        !paused &&
        startedAtRef.current
      ) {
        // Only penalise if the app genuinely went to background.
        // Pulling the control center (active→inactive→active) is never penalised.
        if (wentToBackgroundRef.current && leaveAppAtRef.current) {
          const now = Date.now();
          leftAppCountRef.current += 1;
          leftAppTotalSecRef.current += (now - leaveAppAtRef.current) / 1000;
          eventsRef.current.push({ type: 'returned', at: now });
        }

        // Always reset departure state
        leaveAppAtRef.current = null;
        wentToBackgroundRef.current = false;

        // Always re-sync remaining time (timestamp-based compensation for lock screen)
        const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
        const remaining = Math.max(0, remainingAtPauseRef.current - elapsed);
        setSecs(remaining);
        if (remaining <= 0) {
          stopInterval();
          setPhase('reflection');
          onComplete?.();
        } else {
          startInterval();
        }
      }

      // 更新前一個狀態（必須在處理邏輯之後）
      prevAppStateRef.current = nextState;
    };

    const sub = AppState.addEventListener('change', handler);
    return () => sub.remove();
  }, [phase, paused, startInterval, stopInterval, onComplete]);

  // ── Sync duration when params change (before timer starts) ──
  useEffect(() => {
    if (phase !== 'timer' && phase !== 'reflection') {
      remainingAtPauseRef.current = durationSeconds;
      plannedRef.current = durationSeconds;
      setSecs(durationSeconds);
    }
  }, [durationSeconds, phase]);

  // ── Cleanup on unmount ────────────────────────
  useEffect(() => () => stopInterval(), [stopInterval]);

  // ── Public actions ────────────────────────────

  const start = useCallback(() => {
    const now = Date.now();

    // Reset all FOCO tracking
    wallStartRef.current = now;
    plannedRef.current = durationSeconds;
    pauseCountRef.current = 0;
    pauseTotalSecRef.current = 0;
    pauseStartRef.current = null;
    leftAppCountRef.current = 0;
    leftAppTotalSecRef.current = 0;
    leaveAppAtRef.current = null;
    eventsRef.current = [];

    // Timer state
    startedAtRef.current = now;
    remainingAtPauseRef.current = durationSeconds;
    setSecs(durationSeconds);
    setPaused(false);
    setPhase('timer');
    startInterval();
  }, [durationSeconds, startInterval]);

  const pause = useCallback(() => {
    if (phase !== 'timer' || paused) return;
    stopInterval();

    // Snapshot remaining
    const elapsed = startedAtRef.current
      ? Math.floor((Date.now() - startedAtRef.current) / 1000)
      : 0;
    remainingAtPauseRef.current = Math.max(0, remainingAtPauseRef.current - elapsed);
    startedAtRef.current = null;

    // FOCO: track pause
    pauseCountRef.current += 1;
    const pauseNow = Date.now();
    pauseStartRef.current = pauseNow;
    eventsRef.current.push({ type: 'pause', at: pauseNow });

    setPaused(true);
  }, [phase, paused, stopInterval]);

  const resume = useCallback(() => {
    if (phase !== 'timer' || !paused) return;

    // FOCO: accumulate pause duration
    if (pauseStartRef.current) {
      const resumeNow = Date.now();
      pauseTotalSecRef.current += (resumeNow - pauseStartRef.current) / 1000;
      pauseStartRef.current = null;
      eventsRef.current.push({ type: 'resume', at: resumeNow });
    }

    startedAtRef.current = Date.now();
    setPaused(false);
    startInterval();
  }, [phase, paused, startInterval]);

  const skipToReflection = useCallback(() => {
    stopInterval();
    startedAtRef.current = null;
    setPhase('reflection');
  }, [stopInterval]);

  const reset = useCallback(() => {
    stopInterval();
    startedAtRef.current = null;
    remainingAtPauseRef.current = durationSeconds;
    wallStartRef.current = null;
    pauseCountRef.current = 0;
    pauseTotalSecRef.current = 0;
    leftAppCountRef.current = 0;
    leftAppTotalSecRef.current = 0;
    eventsRef.current = [];
    setSecs(durationSeconds);
    setPaused(false);
    setPhase('detail');
  }, [durationSeconds, stopInterval]);

  /** focus.tsx 在結束時呼叫，取得完整的追蹤快照 */
  const getSnapshot = useCallback((): TimerSnapshot => {
    // 如果目前暫停中，先結算這次暫停的時間
    const extraPauseSec =
      pauseStartRef.current ? (Date.now() - pauseStartRef.current) / 1000 : 0;
    // 如果 App 目前在背景（不太可能在這裡呼叫，但以防萬一）
    const extraLeftAppSec =
      leaveAppAtRef.current ? (Date.now() - leaveAppAtRef.current) / 1000 : 0;

    return {
      plannedDuration: plannedRef.current,
      startedAt: wallStartRef.current ?? Date.now(),
      pauseCount: pauseCountRef.current,
      pauseTotalSec: pauseTotalSecRef.current + extraPauseSec,
      leftAppCount: leftAppCountRef.current + (extraLeftAppSec > 0 ? 1 : 0),
      leftAppTotalSec: leftAppTotalSecRef.current + extraLeftAppSec,
      taskId: taskIdRef.current,
      events: [...eventsRef.current],
    };
  }, []);

  const setTaskId = useCallback((id: string | null) => {
    taskIdRef.current = id;
  }, []);

  const progress = secs / durationSeconds; // 1 → 0
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');

  return {
    phase,
    setPhase,
    secs,
    paused,
    progress,
    mm,
    ss,
    start,
    pause,
    resume,
    skipToReflection,
    reset,
    getSnapshot,
    setTaskId,
  };
}
