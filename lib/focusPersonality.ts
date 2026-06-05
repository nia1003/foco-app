import type { FocusType } from '@/types';

export type FocusPersonalityConfidence = 'low' | 'medium' | 'high';

export interface FocusPersonalitySessionInput {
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
  focus_type_result?: FocusType | null;
}

export interface FocusPersonalityTypeScore {
  type: FocusType;
  score: number;
}

export interface FocusPersonalityResult {
  dominantType: FocusType;
  confidence: FocusPersonalityConfidence;
  typeScores: Record<FocusType, number>;
  typeScoreList: FocusPersonalityTypeScore[];
  reasonChips: string[];
  riskSignals: string[];
  recommendation: string;
  sessionCount: number;
  recentSessionCount: number;
  // Aggregated stats for the detail page
  avgQuality: number;
  avgCompletion: number;
  avgInterruptions: number;
  trend: number; // positive = improving, negative = declining
}

export interface BuildFocusPersonalityOptions {
  recentWindow?: number;
  minimumConfidenceSessions?: number;
}

const TYPES: FocusType[] = ['conscientiousness', 'dominance', 'steadiness', 'influence'];

function asNumber(value: number | null | undefined): number {
  return Number.isFinite(value) ? Number(value) : 0;
}

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

function average(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function round(value: number): number {
  return Math.round(clamp(value));
}

function completionPercent(session: FocusPersonalitySessionInput): number {
  if (typeof session.completion_percent === 'number') {
    return clamp(session.completion_percent);
  }

  const planned = asNumber(session.planned_duration);
  if (planned <= 0) return session.completed ? 100 : 0;
  return clamp((asNumber(session.actual_duration) / planned) * 100);
}

function objectiveCompletionPercent(session: FocusPersonalitySessionInput): number {
  const planned = asNumber(session.planned_duration);
  if (planned <= 0) return session.completed ? 100 : 0;
  return clamp((asNumber(session.actual_duration) / planned) * 100);
}

function qualityScore(session: FocusPersonalitySessionInput): number {
  if (typeof session.quality_score === 'number') return clamp(session.quality_score);
  return completionPercent(session);
}

function timestamp(session: FocusPersonalitySessionInput): number {
  const raw = session.ended_at ?? session.started_at;
  if (!raw) return 0;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

function sortNewestFirst(sessions: FocusPersonalitySessionInput[]): FocusPersonalitySessionInput[] {
  return [...sessions].sort((a, b) => timestamp(b) - timestamp(a));
}

function standardDeviation(values: number[]): number {
  if (values.length <= 1) return 0;
  const avg = average(values);
  const variance = average(values.map((value) => (value - avg) ** 2));
  return Math.sqrt(variance);
}

function metrics(sessions: FocusPersonalitySessionInput[]) {
  const completionValues = sessions.map(completionPercent);
  const objectiveCompletionValues = sessions.map(objectiveCompletionPercent);
  const qualityValues = sessions.map(qualityScore);
  const interruptionCountValues = sessions.map(
    (session) => asNumber(session.pause_count) + asNumber(session.left_app_count),
  );
  const interruptionSecValues = sessions.map(
    (session) => asNumber(session.pause_total_sec) + asNumber(session.left_app_total_sec),
  );
  const completedRate = sessions.length
    ? sessions.filter((session) => session.completed).length / sessions.length
    : 0;
  const reflectionCount = sessions.filter(
    (session) => typeof session.completion_percent === 'number' || typeof session.mood_score === 'number',
  ).length;
  const reasons = new Set(
    sessions.flatMap((session) => session.distraction_reasons ?? [])
      .map((reason) => reason.trim())
      .filter(Boolean),
  );

  const newestThree = qualityValues.slice(0, 3);
  const olderRecent = qualityValues.slice(3);
  const trend = newestThree.length && olderRecent.length
    ? average(newestThree) - average(olderRecent)
    : 0;

  return {
    sessionCount: sessions.length,
    avgCompletion: average(completionValues),
    avgObjectiveCompletion: average(objectiveCompletionValues),
    avgQuality: average(qualityValues),
    completedRate,
    avgInterruptions: average(interruptionCountValues),
    avgInterruptionSec: average(interruptionSecValues),
    qualityConsistency: clamp(100 - standardDeviation(qualityValues) * 2),
    reflectionCoverage: sessions.length ? (reflectionCount / sessions.length) * 100 : 0,
    distinctReasonCount: reasons.size,
    trend,
    completionGap: average(completionValues.map((value, index) => (
      Math.abs(value - objectiveCompletionValues[index])
    ))),
  };
}

function scoreSessions(sessions: FocusPersonalitySessionInput[]): Record<FocusType, number> {
  const m = metrics(sessions);
  const lowInterruption = clamp(100 - m.avgInterruptions * 16 - m.avgInterruptionSec / 12);
  const interruptionContext = clamp(m.avgInterruptions * 18 + m.avgInterruptionSec / 10);
  const positiveTrend = clamp(50 + m.trend * 2);
  const stableTrend = clamp(100 - Math.abs(m.trend) * 3);
  const completionReliability = m.avgCompletion * 0.6 + m.completedRate * 40;
  const reflectionSignal = clamp(m.reflectionCoverage * 0.7 + m.distinctReasonCount * 8);
  const selfAwareness = clamp(100 - m.completionGap * 2);

  return {
    conscientiousness: round(
      m.avgQuality * 0.36 +
      completionReliability * 0.34 +
      lowInterruption * 0.18 +
      selfAwareness * 0.12,
    ),
    dominance: round(
      m.avgObjectiveCompletion * 0.34 +
      m.completedRate * 100 * 0.28 +
      positiveTrend * 0.22 +
      clamp(100 - m.avgInterruptionSec / 8) * 0.16,
    ),
    steadiness: round(
      lowInterruption * 0.35 +
      m.qualityConsistency * 0.28 +
      stableTrend * 0.17 +
      m.avgQuality * 0.2,
    ),
    influence: round(
      reflectionSignal * 0.32 +
      interruptionContext * 0.24 +
      positiveTrend * 0.18 +
      clamp(100 - Math.abs(m.avgCompletion - 70) * 1.5) * 0.16 +
      selfAwareness * 0.1,
    ),
  };
}

function topType(scores: Record<FocusType, number>): FocusType {
  return TYPES.reduce((best, type) => (
    scores[type] > scores[best] ? type : best
  ), TYPES[0]);
}

function confidenceFor(
  scores: Record<FocusType, number>,
  sessions: FocusPersonalitySessionInput[],
  minimumConfidenceSessions: number,
): FocusPersonalityConfidence {
  if (sessions.length < minimumConfidenceSessions) return 'low';

  const sortedScores = TYPES.map((type) => scores[type]).sort((a, b) => b - a);
  const margin = sortedScores[0] - sortedScores[1];
  const withQuality = sessions.filter((session) => typeof session.quality_score === 'number').length;
  const dataCoverage = sessions.length ? withQuality / sessions.length : 0;

  if (sessions.length >= 8 && margin >= 4 && dataCoverage >= 0.6) return 'high';
  if (margin >= 2 && dataCoverage >= 0.4) return 'medium';
  return 'low';
}

function guardedDominantType(
  recentSessions: FocusPersonalitySessionInput[],
  scores: Record<FocusType, number>,
): FocusType {
  const candidate = topType(scores);
  if (recentSessions.length < 4) return candidate;

  const withoutNewest = recentSessions.slice(1);
  const previousTop = topType(scoreSessions(withoutNewest));
  if (previousTop === candidate) return candidate;

  const support = recentSessions
    .slice(0, 3)
    .filter((session) => topType(scoreSessions([session])) === candidate)
    .length;

  return support >= 2 ? candidate : previousTop;
}

function buildReasonChips(
  sessions: FocusPersonalitySessionInput[],
  scores: Record<FocusType, number>,
): string[] {
  const m = metrics(sessions);
  const chips = [
    `最近 ${sessions.length} 次完成率 ${Math.round(m.avgCompletion)}%`,
    `平均品質 ${Math.round(m.avgQuality)} 分`,
    `平均中斷 ${Math.round(m.avgInterruptions * 10) / 10} 次`,
  ];

  if (m.trend >= 5) chips.push('最近品質正在上升');
  if (m.trend <= -5) chips.push('最近品質正在下降');
  chips.push(`主型分數 ${scores[topType(scores)]}`);

  return chips.slice(0, 5);
}

function buildRiskSignals(sessions: FocusPersonalitySessionInput[]): string[] {
  const m = metrics(sessions);
  const risks: string[] = [];

  if (m.sessionCount < 3) risks.push('資料少於 3 次，先視為初步觀察');
  if (m.avgInterruptionSec >= 180) risks.push('中斷累計時間偏高');
  if (m.completionGap >= 25) risks.push('自評完成度與客觀時長落差偏大');
  if (m.trend <= -10) risks.push('最近品質分數有下滑趨勢');

  return risks;
}

function buildRecommendation(
  dominantType: FocusType,
  confidence: FocusPersonalityConfidence,
  sessions: FocusPersonalitySessionInput[],
): string {
  if (confidence === 'low') {
    return '先累積更多專注紀錄，再用最近多次表現判斷長期專注型態。';
  }

  const m = metrics(sessions);
  if (m.avgInterruptionSec >= 180) {
    return '下一輪先處理最常見的分心來源，並把 session 長度調到較容易連續完成的區間。';
  }

  const recommendations: Record<FocusType, string> = {
    conscientiousness: '維持目前的完成節奏，下一步可嘗試把高品質 session 固定在同一時段。',
    dominance: '適合設定明確終點與較短回合，利用近期動能把任務快速推進。',
    steadiness: '穩定度是主要優勢，建議延續低中斷環境並逐步拉長專注時間。',
    influence: '先把分心原因整理成固定的前置檢查，再保留彈性任務安排。',
  };

  return recommendations[dominantType];
}

export function buildFocusPersonality(
  sessions: FocusPersonalitySessionInput[],
  options: BuildFocusPersonalityOptions = {},
): FocusPersonalityResult {
  const recentWindow = options.recentWindow ?? 8;
  const minimumConfidenceSessions = options.minimumConfidenceSessions ?? 3;
  const sortedSessions = sortNewestFirst(sessions);
  const recentSessions = sortedSessions.slice(0, recentWindow);
  const scores = scoreSessions(recentSessions);
  const dominantType = guardedDominantType(recentSessions, scores);
  const confidence = confidenceFor(scores, recentSessions, minimumConfidenceSessions);
  const typeScoreList = TYPES.map((type) => ({ type, score: scores[type] }));

  const m = metrics(recentSessions);

  return {
    dominantType,
    confidence,
    typeScores: scores,
    typeScoreList,
    reasonChips: buildReasonChips(recentSessions, scores),
    riskSignals: buildRiskSignals(recentSessions),
    recommendation: buildRecommendation(dominantType, confidence, recentSessions),
    sessionCount: sortedSessions.length,
    recentSessionCount: recentSessions.length,
    avgQuality: Math.round(m.avgQuality),
    avgCompletion: Math.round(m.avgCompletion),
    avgInterruptions: Math.round(m.avgInterruptions * 10) / 10,
    trend: Math.round(m.trend),
  };
}
