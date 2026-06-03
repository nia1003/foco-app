// ================================================================
// FOCO — Edge Function: session-complete
// 負責：Quality Score → DISC 判斷 → XP 計算 → 寫入 sessions → 更新 pets → 回傳結果
// Runtime: Deno (Supabase Edge Functions)
// ================================================================

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import {
  hasRequiredSessionFields,
  normalizeSessionRequest,
} from './sessionContract.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// ── Quality Score (0–100) ────────────────────────────────────
function calcQualityScore(params: {
  actualDuration: number
  plannedDuration: number
  completionPercent: number | null
  completed: boolean
  earlyStop: boolean
  pauseCount: number
  pauseTotalSec: number
  leftAppCount: number
  leftAppTotalSec: number
}): number {
  const { actualDuration, plannedDuration, completionPercent, completed, earlyStop,
          pauseCount, pauseTotalSec, leftAppCount, leftAppTotalSec } = params

  const durationCompletionRatio = plannedDuration > 0
    ? Math.min(actualDuration / plannedDuration, 1.0)
    : 1.0
  const reflectionCompletionRatio = completionPercent !== null ? completionPercent / 100 : null
  const completionRatio = reflectionCompletionRatio !== null
    ? (reflectionCompletionRatio * 0.7) + (durationCompletionRatio * 0.3)
    : durationCompletionRatio

  if (earlyStop) {
    return Math.round(completionRatio * 40)
  }

  // 完成度 (0–70)
  let score = Math.round(completionRatio * 70)

  // 完成獎勵 (+15)
  if (completed) score += 15

  // 暫停扣分：每次 -5，最多扣 20
  score -= Math.min(pauseCount * 5, 20)
  score -= Math.min(Math.floor(pauseTotalSec / 120) * 3, 9)

  // 切出 App 扣分：每次 -8，最多扣 25
  score -= Math.min(leftAppCount * 8, 25)
  score -= Math.min(Math.floor(leftAppTotalSec / 60) * 5, 20)

  return Math.max(0, Math.min(100, score))
}

// ── DISC 判斷（quality score 作為輔助維度）──────────────────
function calcFocusType(
  completed: boolean,
  pauseCount: number,
  leftAppCount: number,
  qualityScore: number,
): string {
  const interrupts = pauseCount + leftAppCount

  if (completed && qualityScore >= 75)  return 'conscientiousness'
  if (completed && interrupts <= 3)     return 'dominance'
  if (!completed && interrupts <= 2)    return 'steadiness'
  return 'influence'
}

// ── XP 計算（quality score 作為乘數 0.5x～1.5x）─────────────
function calcXP(params: {
  actualDuration: number
  earlyStop: boolean
  qualityScore: number
}): number {
  const { actualDuration, earlyStop, qualityScore } = params
  const mins = actualDuration / 60

  let base: number
  if (mins >= 60)       base = 60
  else if (mins >= 45)  base = 45
  else if (mins >= 30)  base = 30
  else if (mins >= 20)  base = 20
  else if (mins >= 10)  base = 12
  else                  base = 6

  if (earlyStop) return base

  // quality=100 → 1.5x, quality=50 → 1.0x, quality=0 → 0.5x
  const multiplier = 0.50 + (qualityScore / 100)
  return Math.max(Math.round(base * multiplier), 1)
}

// ── 主函式 ───────────────────────────────────────────────────
serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const body = await req.json() as Record<string, unknown>
    const request = normalizeSessionRequest(body)

    if (!hasRequiredSessionFields(request)) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: user_id, pet_id, actual_duration, planned_duration' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const {
      user_id,
      pet_id,
      task_id,
      planned_duration,
      actual_duration,
      pause_count,
      pause_total_sec,
      left_app_count,
      left_app_total_sec,
      completed,
      early_stop,
      started_at,
      events,
      distraction_reasons,
      completion_percent,
      mood_score,
    } = request

    const ended_at = new Date().toISOString()

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    // ── 1. Quality Score → DISC → XP ─────────────────────────
    const qualityScore = calcQualityScore({
      actualDuration:  actual_duration,
      plannedDuration: planned_duration,
      completionPercent: completion_percent,
      completed:        completed,
      earlyStop:       early_stop,
      pauseCount:      pause_count,
      pauseTotalSec:   pause_total_sec,
      leftAppCount:    left_app_count,
      leftAppTotalSec: left_app_total_sec,
    })

    const focusType = calcFocusType(completed, pause_count, left_app_count, qualityScore)

    const xpGained = calcXP({
      actualDuration: actual_duration,
      earlyStop:      early_stop,
      qualityScore,
    })

    // ── 2. Transactional write: session, pet XP, optional task status ──
    const { data: transactionResult, error: transactionError } = await supabase
      .rpc('complete_focus_session_transaction', {
        p_user_id: user_id,
        p_pet_id: pet_id,
        p_task_id: task_id,
        p_planned_duration: planned_duration,
        p_actual_duration: actual_duration,
        p_pause_count: pause_count,
        p_pause_total_sec: pause_total_sec,
        p_left_app_count: left_app_count,
        p_left_app_total_sec: left_app_total_sec,
        p_completed: completed,
        p_early_stop: early_stop,
        p_focus_type_result: focusType,
        p_xp_earned: xpGained,
        p_quality_score: qualityScore,
        p_started_at: started_at,
        p_ended_at: ended_at,
        p_events: events,
        p_distraction_reasons: distraction_reasons,
        p_completion_percent: completion_percent,
        p_mood_score: mood_score,
      })

    if (transactionError) throw transactionError

    // ── 3. 回傳（含 quality_score 供前端顯示）────────────────
    return new Response(
      JSON.stringify(transactionResult),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )

  } catch (err: unknown) {
    const message = err instanceof Error
      ? err.message
      : (err as any)?.message ?? JSON.stringify(err)
    return new Response(
      JSON.stringify({ error: message }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
})
