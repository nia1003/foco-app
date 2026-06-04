export type SessionEventType = 'pause' | 'resume' | 'left_app' | 'returned'

export interface SessionEvent {
  type: SessionEventType
  at: number
}

export interface NormalizedSessionRequest {
  user_id: string | null
  pet_id: string | null
  task_id: string | null
  planned_duration: number | null
  actual_duration: number | null
  pause_count: number
  pause_total_sec: number
  left_app_count: number
  left_app_total_sec: number
  completed: boolean
  early_stop: boolean
  started_at: string | null
  events: SessionEvent[]
  distraction_reasons: string[]
  completion_percent: number | null
  mood_score: number | null
}

const EVENT_TYPES = new Set<SessionEventType>([
  'pause',
  'resume',
  'left_app',
  'returned',
])

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
}

function asNonNegativeInteger(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.round(value))
    : fallback
}

function asRequiredDuration(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.round(value))
    : null
}

function asBoolean(value: unknown): boolean {
  return value === true
}

function normalizeEvents(value: unknown): SessionEvent[] {
  if (!Array.isArray(value)) return []

  return value
    .filter((event): event is Record<string, unknown> => {
      if (!event || typeof event !== 'object') return false
      return EVENT_TYPES.has(event.type as SessionEventType) &&
        typeof event.at === 'number' &&
        Number.isFinite(event.at)
    })
    .map((event) => ({
      type: event.type as SessionEventType,
      at: Math.round(event.at as number),
    }))
}

function normalizeTags(value: unknown): string[] {
  if (!Array.isArray(value)) return []

  return value
    .filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0)
    .map((tag) => tag.trim())
}

export function normalizeSessionRequest(body: Record<string, unknown>): NormalizedSessionRequest {
  const completionPercent =
    typeof body.completion_percent === 'number' && Number.isFinite(body.completion_percent)
      ? Math.max(0, Math.min(100, Math.round(body.completion_percent)))
      : null

  const moodScore =
    typeof body.mood_score === 'number' && Number.isFinite(body.mood_score)
      ? Math.max(1, Math.min(5, Math.round(body.mood_score)))
      : null

  const completed =
    completionPercent !== null
      ? completionPercent >= 90
      : asBoolean(body.completed)

  const earlyStop = asBoolean(body.early_stop) && !completed

  return {
    user_id: asString(body.user_id),
    pet_id: asString(body.pet_id),
    task_id: asString(body.task_id),
    planned_duration: asRequiredDuration(body.planned_duration),
    actual_duration: asRequiredDuration(body.actual_duration),
    pause_count: asNonNegativeInteger(body.pause_count),
    pause_total_sec: asNonNegativeInteger(body.pause_total_sec),
    left_app_count: asNonNegativeInteger(body.left_app_count),
    left_app_total_sec: asNonNegativeInteger(body.left_app_total_sec),
    completed,
    early_stop: earlyStop,
    started_at: asString(body.started_at),
    events: normalizeEvents(body.events),
    distraction_reasons: normalizeTags(body.distraction_reasons),
    completion_percent: completionPercent,
    mood_score: moodScore,
  }
}

export function hasRequiredSessionFields(
  request: NormalizedSessionRequest,
): request is NormalizedSessionRequest & {
  user_id: string
  pet_id: string
  planned_duration: number
  actual_duration: number
} {
  return Boolean(
    request.user_id &&
    request.pet_id &&
    request.actual_duration !== null &&
    request.planned_duration !== null,
  )
}

export function isMissingOptionalSessionColumnError(error: unknown): boolean {
  const record = error as Record<string, unknown> | null
  const code = typeof record?.code === 'string' ? record.code : ''
  const text = [record?.message, record?.details, record?.hint]
    .filter((value): value is string => typeof value === 'string')
    .join(' ')

  return (
    code === 'PGRST204' ||
    /distraction_reasons|completion_percent|mood_score|events|schema cache|column .* does not exist/i.test(text)
  )
}

export function isMissingSessionTransactionRpcError(error: unknown): boolean {
  const record = error as Record<string, unknown> | null
  const text = [record?.message, record?.details, record?.hint]
    .filter((value): value is string => typeof value === 'string')
    .join(' ')

  return /complete_focus_session_transaction/i.test(text) &&
    /schema cache|could not find the function|function .* does not exist/i.test(text)
}

export function withSessionResultDefaults(
  result: unknown,
  defaults: { quality_score: number },
): Record<string, unknown> {
  const normalized =
    result && typeof result === 'object' && !Array.isArray(result)
      ? { ...(result as Record<string, unknown>) }
      : {}

  if (!Number.isFinite(normalized.quality_score)) {
    normalized.quality_score = defaults.quality_score
  }

  return normalized
}
