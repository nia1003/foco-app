// ─────────────────────────────────────────────
// FOCO Service — Session / Pet / Task API
// 全部走 Supabase（DB + Edge Function）
// ─────────────────────────────────────────────
import { clearLocalSupabaseSession, getCurrentSession, supabase } from '@/lib/supabase';
import {
  buildFocusTrackingReadModel,
  type FocusTrackingReadModel,
  type FocusTrackingSessionInput,
} from '@/lib/focusTrackingReadModel';
import {
  resolveDisplayName,
  shouldSyncDbName,
  isPlaceholderName,
} from '@/lib/displayName';
import type { SessionPayload, SessionResult, FocoPet, Task, SessionRecord, DayData, SessionSummary, TaskCategory, LeaderboardEntry, LeaderboardPeriod, LeaderboardSettings } from '@/types';

// ── 等級門檻（index = level - 1）────────────────
const XP_THRESHOLDS = [0, 100, 250, 500, 900];

function xpNextLevel(level: number): number {
  return level < 5 ? XP_THRESHOLDS[level] : 900;
}

function assertValidSessionResult(payload: SessionPayload, result: SessionResult): void {
  if (!result.session_id) {
    throw new Error('Session save returned an invalid result. Please try again.');
  }

  if (result.pet_id !== payload.pet_id) {
    throw new Error('Session saved with a different companion. Please reload pets and try again.');
  }

  if (
    !Number.isFinite(result.xp_gained) ||
    result.xp_gained <= 0 ||
    !Number.isFinite(result.new_xp) ||
    !Number.isFinite(result.new_level) ||
    !Number.isFinite(result.xp_next_level)
  ) {
    throw new Error('Session saved, but reward data was invalid. Please reload pets and try again.');
  }

  if (!Number.isFinite(result.quality_score) || result.quality_score < 0 || result.quality_score > 100) {
    throw new Error('Session saved, but score data was invalid. Please reload sessions and try again.');
  }
}

async function hydrateSessionResultScore(
  payload: SessionPayload,
  result: SessionResult,
): Promise<SessionResult> {
  if (Number.isFinite(result.quality_score) && result.quality_score >= 0 && result.quality_score <= 100) {
    return result;
  }

  if (typeof result.quality_score === 'number') {
    return result;
  }

  if (!result.session_id) {
    return result;
  }

  const { data, error } = await supabase
    .from('sessions')
    .select('quality_score')
    .eq('id', result.session_id)
    .eq('user_id', payload.user_id)
    .single();

  if (error) {
    return result;
  }

  const qualityScore = (data as { quality_score?: unknown } | null)?.quality_score;
  if (!Number.isFinite(qualityScore) || (qualityScore as number) < 0 || (qualityScore as number) > 100) {
    return result;
  }

  return {
    ...result,
    quality_score: qualityScore as number,
  };
}

// ── pet-chat（呼叫 Supabase Edge Function → Together AI）────
export async function chatWithPet(petId: string, message: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('pet-chat', {
    body: { petId, message },
  });

  if (error) {
    const ctx = (error as { context?: { status?: number; json?: () => Promise<any> } }).context;
    if (ctx?.status === 429) throw new Error('rate_limited');
    try {
      const body = await ctx?.json?.();
      if (body?.error === 'rate_limited') throw new Error('rate_limited');
      if (body?.detail) console.error('[chat] ai detail:', body.detail);
    } catch (inner) {
      if (inner instanceof Error && inner.message === 'rate_limited') throw inner;
    }
    throw new Error('ai_error');
  }

  const reply = data?.reply as string | undefined;
  if (!reply) throw new Error('empty_reply');
  return reply;
}

// ── session-complete（呼叫 Supabase Edge Function）
export async function completeSession(payload: SessionPayload): Promise<SessionResult> {
  const session = await getCurrentSession();
  if (!session) throw new Error('Not authenticated');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

  const res = await fetch(
    `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/session-complete`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    },
  ).finally(() => clearTimeout(timeout));

  if (!res.ok) {
    const msg = await res.text();
    if (res.status === 401 || res.status === 403) {
      await clearLocalSupabaseSession();
      throw new Error('Not authenticated');
    }
    throw new Error(msg || 'session-complete failed');
  }

  const result = await hydrateSessionResultScore(payload, await res.json() as SessionResult);
  assertValidSessionResult(payload, result);
  return result;
}

// ── getPets — 取得 user 所有寵物（多寵物支援）──────
export async function getPets(userId: string): Promise<FocoPet[]> {
  const { data, error } = await supabase
    .from('pets')
    .select('id, owner_id, name, level, xp')
    .eq('owner_id', userId)
    .order('created_at', { ascending: true });

  if (error) throw error;

  return (data as any[]).map((row) => ({
    ...row,
    xp_next_level: xpNextLevel(row.level),
  }));
}

// ── getPet — 向下相容 wrapper（取第一隻）───────────
export async function getPet(userId: string): Promise<FocoPet> {
  const pets = await getPets(userId);
  if (!pets.length) throw new Error('No pet found');
  return pets[0];
}

// ── getSessions ───────────────────────────────
export async function getSessions(userId: string): Promise<{
  sessions: SessionRecord[];
  summary: { total_focus_sec: number; streak_days: number; total_sessions: number };
}> {
  const { data, error } = await supabase
    .from('sessions')
    .select('id, task_id, planned_duration, actual_duration, pause_count, pause_total_sec, left_app_count, left_app_total_sec, completed, early_stop, focus_type_result, xp_earned, quality_score, completion_percent, mood_score, distraction_reasons, started_at, ended_at, events, tasks(title)')
    .eq('user_id', userId)
    .order('ended_at', { ascending: false });

  if (error) throw error;

  const sessions = data as unknown as SessionRecord[];
  const totalFocusSec = sessions.reduce((s, r) => s + r.actual_duration, 0);
  const streakDays = calcStreak(sessions.map((r) => r.ended_at));

  return {
    sessions,
    summary: {
      total_focus_sec: totalFocusSec,
      streak_days: streakDays,
      total_sessions: sessions.length,
    },
  };
}

export async function getFocusTrackingReadModel(
  userId: string,
  limit = 20,
): Promise<FocusTrackingReadModel> {
  const { data, error } = await supabase
    .from('sessions')
    .select('id, planned_duration, actual_duration, pause_count, pause_total_sec, left_app_count, left_app_total_sec, completed, early_stop, quality_score, completion_percent, mood_score, distraction_reasons, started_at, ended_at, events')
    .eq('user_id', userId)
    .order('ended_at', { ascending: false })
    .limit(limit);

  if (error) throw error;

  return buildFocusTrackingReadModel((data ?? []) as FocusTrackingSessionInput[]);
}

function calcStreak(endedAtList: string[]): number {
  if (!endedAtList.length) return 0;
  const days = [...new Set(endedAtList.map((d) => d.slice(0, 10)))].sort().reverse();
  let streak = 1;
  for (let i = 1; i < days.length; i++) {
    const diff =
      (new Date(days[i - 1]).getTime() - new Date(days[i]).getTime()) / 86_400_000;
    if (diff === 1) streak++;
    else break;
  }
  return streak;
}

// ── getTasks ──────────────────────────────────
export async function getTasks(userId: string): Promise<{ tasks: Task[] }> {
  const baseSelect = 'id, user_id, title, duration_min, status, category, created_at, icon_type, icon_value, completion_percent, deadline_at';
  let { data, error }: { data: unknown[] | null; error: any } = await supabase
    .from('tasks')
    .select(`${baseSelect}, memo`)
    .eq('user_id', userId)
    .neq('status', 'deleted')        // 軟刪除：status='deleted' 的不顯示
    .order('created_at', { ascending: false });

  if (error) {
    const fallback = await supabase
      .from('tasks')
      .select(baseSelect)
      .eq('user_id', userId)
      .neq('status', 'deleted')
      .order('created_at', { ascending: false });
    data = fallback.data;
    error = fallback.error;
  }

  if (error) throw error;
  return {
    tasks: (data as Task[]).map((t) => ({
      ...t,
      category: t.category ?? 'task',
    })),
  };
}

// ── createTask ────────────────────────────────
export async function createTask(
  userId: string,
  title: string,
  durationMin: number,
  options?: {
    category?: 'task' | 'daily';
    icon_type?: 'emoji' | 'svg';
    icon_value?: string;
    memo?: string;
    deadline_at?: string | null;
  },
): Promise<Task> {
  const category = options?.category ?? 'task';
  const row: Record<string, unknown> = {
    user_id: userId,
    title,
    duration_min: durationMin,
    category,
    icon_type: options?.icon_type ?? 'svg',
    icon_value: options?.icon_value ?? 'target',
  };
  if (options?.memo) {
    row.memo = options.memo;
  }
  if (options?.deadline_at !== undefined) {
    row.deadline_at = options.deadline_at;
  }

  let { data, error } = await supabase
    .from('tasks')
    .insert(row)
    .select()
    .single();

  if (error && options?.memo) {
    delete row.memo;
    const fallback = await supabase
      .from('tasks')
      .insert(row)
      .select()
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error) throw error;
  return data as Task;
}

// ── updateTask ────────────────────────────────
export async function updateTask(
  taskId: string,
  updates: {
    title?: string;
    durationMin?: number;
    category?: TaskCategory;
    icon_type?: 'emoji' | 'svg' | null;
    icon_value?: string | null;
    memo?: string | null;
    deadline_at?: string | null;
  },
): Promise<Task> {
  const row: Record<string, unknown> = {};

  if (updates.title !== undefined) row.title = updates.title;
  if (updates.durationMin !== undefined) row.duration_min = updates.durationMin;
  if (updates.category !== undefined) row.category = updates.category;
  if (updates.icon_type !== undefined) row.icon_type = updates.icon_type;
  if (updates.icon_value !== undefined) row.icon_value = updates.icon_value;
  if (updates.memo !== undefined) row.memo = updates.memo;
  if (updates.deadline_at !== undefined) row.deadline_at = updates.deadline_at;

  let { data, error } = await supabase
    .from('tasks')
    .update(row)
    .eq('id', taskId)
    .select()
    .single();

  if (error && Object.prototype.hasOwnProperty.call(row, 'memo')) {
    const fallbackRow = { ...row };
    delete (fallbackRow as { memo?: unknown }).memo;
    const fallback = await supabase
      .from('tasks')
      .update(fallbackRow)
      .eq('id', taskId)
      .select()
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error) throw error;
  return data as Task;
}

// ── updateTaskProgress — 更新任務完成進度 ──────────
export async function updateTaskProgress(taskId: string, completionPercent: number): Promise<void> {
  const isDone = completionPercent >= 100;
  const { error } = await supabase
    .from('tasks')
    .update({
      completion_percent: completionPercent,
      ...(isDone ? { status: 'done' } : {}),
    })
    .eq('id', taskId);
  if (error) throw error;
}

// ── deleteTask（軟刪除 — status='deleted'）───────
// 注意：等亮節執行 supabase/migrations/add_deleted_to_tasks.sql 之後
// 可改成 update({ deleted: true }) + getTasks 改 .eq('deleted', false)
export async function deleteTask(taskId: string): Promise<void> {
  const { error } = await supabase
    .from('tasks')
    .update({ status: 'deleted' })
    .eq('id', taskId);
  if (error) throw error;
}

// ── fetchHomeStats — Home 頁面三格統計數據 ──────────
export interface HomeStats {
  sessionsThisWeek: number;
  focusTimeToday: number;  // minutes
  streakDays: number;
}

export async function fetchHomeStats(userId: string): Promise<HomeStats> {
  // Figure out this week's Monday (ISO week: Mon=0)
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0=Sun,1=Mon,...6=Sat
  const daysFromMon = (dayOfWeek + 6) % 7;
  const monday = new Date(now);
  monday.setDate(now.getDate() - daysFromMon);
  monday.setHours(0, 0, 0, 0);

  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  // Fetch all sessions since Monday (includes today)
  const { data, error } = await supabase
    .from('sessions')
    .select('actual_duration, ended_at')
    .eq('user_id', userId)
    .gte('ended_at', monday.toISOString())
    .order('ended_at', { ascending: false });

  if (error) throw error;

  const rows = (data ?? []) as { actual_duration: number; ended_at: string }[];

  // Sessions this week
  const sessionsThisWeek = rows.length;

  // Focus time today (seconds → minutes)
  const todayIso = todayStart.toISOString();
  const focusTodaySec = rows
    .filter((r) => r.ended_at >= todayIso)
    .reduce((sum, r) => sum + (r.actual_duration ?? 0), 0);
  const focusTimeToday = Math.round(focusTodaySec / 60);

  // Streak days — fetch all sessions to calculate full streak
  const { data: allData } = await supabase
    .from('sessions')
    .select('ended_at')
    .eq('user_id', userId)
    .order('ended_at', { ascending: false });

  const streakDays = calcStreak(((allData ?? []) as { ended_at: string }[]).map((r) => r.ended_at));

  return { sessionsThisWeek, focusTimeToday, streakDays };
}

// ── getCalendarData — 取得某月每天的 session 數量 ──
export async function getCalendarData(userId: string, year: number, month: number): Promise<DayData[]> {
  const pad = (n: number) => String(n).padStart(2, '0');
  const rangeStart = `${year}-${pad(month)}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const rangeEnd = `${year}-${pad(month)}-${pad(lastDay)}T23:59:59Z`;

  const { data, error } = await supabase
    .from('sessions')
    .select('id, actual_duration, completed, xp_earned, quality_score, started_at, ended_at, tasks(title)')
    .eq('user_id', userId)
    .gte('ended_at', rangeStart)
    .lte('ended_at', rangeEnd)
    .order('ended_at', { ascending: true });

  if (error) throw error;

  const byDate = new Map<string, SessionSummary[]>();
  for (const row of data as any[]) {
    const date = (row.ended_at as string).slice(0, 10);
    const tasksData = row.tasks;
    const task_title = Array.isArray(tasksData)
      ? (tasksData[0]?.title ?? null)
      : (tasksData?.title ?? null);
    const summary: SessionSummary = {
      id: row.id,
      duration_min: Math.round(row.actual_duration / 60),
      task_title,
      quality_score: row.quality_score ?? 0,
      xp_earned: row.xp_earned,
      completed: row.completed,
      started_at: row.started_at ?? row.ended_at,
      ended_at: row.ended_at,
    };
    if (!byDate.has(date)) byDate.set(date, []);
    byDate.get(date)!.push(summary);
  }

  return Array.from(byDate.entries()).map(([date, sessions]) => ({
    date,
    session_count: sessions.length,
    total_focus_sec: sessions.reduce((acc, s) => acc + s.duration_min * 60, 0),
    sessions,
  }));
}

// ── getWeekSessions — 取得某週（Mon–Sun）的 sessions ──
export async function getWeekSessions(userId: string, weekStart: string): Promise<DayData[]> {
  const monday = new Date(weekStart);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  const { data, error } = await supabase
    .from('sessions')
    .select('id, actual_duration, completed, xp_earned, quality_score, started_at, ended_at, tasks(title)')
    .eq('user_id', userId)
    .gte('ended_at', weekStart)
    .lte('ended_at', sunday.toISOString().slice(0, 10) + 'T23:59:59Z')
    .order('ended_at', { ascending: true });

  if (error) throw error;

  // Build all 7 days (Mon→Sun) with empty defaults
  const result: DayData[] = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return { date: d.toISOString().slice(0, 10), session_count: 0, total_focus_sec: 0, sessions: [] };
  });

  for (const row of data as any[]) {
    const date = (row.ended_at as string).slice(0, 10);
    const tasksData = row.tasks;
    const task_title = Array.isArray(tasksData)
      ? (tasksData[0]?.title ?? null)
      : (tasksData?.title ?? null);
    const summary: SessionSummary = {
      id: row.id,
      duration_min: Math.round(row.actual_duration / 60),
      task_title,
      quality_score: row.quality_score ?? 0,
      xp_earned: row.xp_earned,
      completed: row.completed,
      started_at: row.started_at ?? row.ended_at,
      ended_at: row.ended_at,
    };
    const entry = result.find((d) => d.date === date);
    if (entry) {
      entry.sessions.push(summary);
      entry.session_count++;
      entry.total_focus_sec += summary.duration_min * 60;
    }
  }

  return result;
}

// ── getFocusLeaderboard — 本日／本週專注時間排行（RPC）──
export async function getFocusLeaderboard(
  period: LeaderboardPeriod,
): Promise<LeaderboardEntry[]> {
  const { data, error } = await supabase.rpc('get_focus_leaderboard', {
    p_period: period,
  });
  if (error) throw error;

  return (data ?? []).map(
    (row: {
      rank: number;
      user_id: string;
      display_name: string | null;
      focus_seconds?: number;
      focus_minutes: number;
      session_count: number;
      is_anonymous?: boolean;
      total_xp?: number;
    }) => {
      const focusSeconds = Number(
        row.focus_seconds ?? (Number(row.focus_minutes ?? 0) * 60),
      );
      return {
        rank: Number(row.rank),
        user_id: row.user_id,
        display_name: row.is_anonymous
          ? 'User'
          : (row.display_name?.trim() || 'User'),
        focus_seconds: focusSeconds,
        focus_minutes: Number(row.focus_minutes ?? Math.floor(focusSeconds / 60)),
        session_count: Number(row.session_count ?? 0),
        is_anonymous: Boolean(row.is_anonymous),
      };
    },
  );
}

export interface UserSocialProfile {
  displayName: string;
  anonymous: boolean;
}

/** Keep public.users.name in sync with auth metadata / email for leaderboard & study room. */
export async function ensureUserDisplayNameSynced(
  userId: string,
  email: string | null | undefined,
  authName: string | null | undefined,
): Promise<string> {
  const { data, error } = await supabase
    .from('users')
    .select('name, email')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;

  const resolved = resolveDisplayName({
    dbName: data?.name,
    authName,
    email: email ?? data?.email,
  });

  if (shouldSyncDbName(data?.name) && !isPlaceholderName(resolved)) {
    await supabase.from('users').update({ name: resolved }).eq('id', userId);
  }

  return resolved;
}

export async function getUserSocialProfile(
  userId: string,
  authName?: string | null,
  email?: string | null,
): Promise<UserSocialProfile> {
  const { data, error } = await supabase
    .from('users')
    .select('name, email, leaderboard_anonymous')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;

  const displayName = await ensureUserDisplayNameSynced(
    userId,
    email ?? data?.email,
    authName ?? null,
  );

  return {
    displayName,
    anonymous: data?.leaderboard_anonymous ?? false,
  };
}

export async function getLeaderboardSettings(
  userId: string,
): Promise<LeaderboardSettings> {
  const profile = await getUserSocialProfile(userId);
  return { anonymous: profile.anonymous };
}

export async function updateLeaderboardSettings(
  userId: string,
  patch: Partial<LeaderboardSettings>,
): Promise<void> {
  const row: Record<string, unknown> = {
    leaderboard_opt_in: true,
  };
  if (patch.anonymous !== undefined) row.leaderboard_anonymous = patch.anonymous;

  const { error } = await supabase.from('users').update(row).eq('id', userId);
  if (error) throw error;
}
