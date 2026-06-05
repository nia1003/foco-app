import type { FocusType } from '@/types';

export interface FocusPersonalityCopy {
  label: string;
  englishLabel: string;
  tagline: string;
  description: string;
  strengths: string[];
  watchout: string;
  /** Actionable tips shown on the detail page — "下次開始前可以做這件事" */
  tips: string[];
}

export const FOCUS_PERSONALITY_COPY: Record<FocusType, FocusPersonalityCopy> = {
  conscientiousness: {
    label: '精準規劃型',
    englishLabel: 'Conscientiousness',
    tagline: '重視品質與完成標準',
    description:
      '你通常會在品質分、完成可靠度與反思一致性上表現穩定，適合把任務拆清楚後逐步完成。',
    strengths: ['品質穩定', '善於規劃', '重視回顧', '完成標準清楚'],
    watchout: '若標準拉得太高，可能會延後開始或在細節上停留過久。',
    tips: [
      '開始前把任務拆成 2–3 個明確步驟，寫下來再計時',
      '固定在同一個時段專注，減少每次都要重新準備的成本',
      '「夠好」就可以開始，不需要等一切就緒',
    ],
  },
  dominance: {
    label: '目標推進型',
    englishLabel: 'Dominance',
    tagline: '擅長用明確終點推進任務',
    description:
      '你比較容易在目標清楚、時間有限的回合中累積動能，適合用短週期把任務快速往前推。',
    strengths: ['行動直接', '終點明確', '推進速度快', '能處理高優先任務'],
    watchout: '若連續安排太滿，可能忽略中斷訊號或低估恢復時間。',
    tips: [
      '設定一個今天一定要完成的明確終點，用 25 分鐘短回合衝刺',
      '兩個 session 之間安排 5 分鐘真正休息，避免累積疲勞',
      '注意到自己想切出 App 時，先在心裡數到 10 再決定',
    ],
  },
  steadiness: {
    label: '穩定節奏型',
    englishLabel: 'Steadiness',
    tagline: '靠固定節奏維持長期專注',
    description:
      '你通常在低中斷、品質穩定與節奏一致時表現最好，適合建立固定時段與可重複的專注流程。',
    strengths: ['節奏穩定', '中斷較少', '適合長期累積', '容易維持習慣'],
    watchout: '若任務需要突然加速或切換，可能需要先設計明確的轉換步驟。',
    tips: [
      '每天固定同一個時段開始，不需要每次重新決定「何時專注」',
      '把手機翻面或放到視線外，減少被動中斷的機會',
      '任務切換前先花 1 分鐘把當前進度記下來，方便下次快速接續',
    ],
  },
  influence: {
    label: '彈性探索型',
    englishLabel: 'Influence',
    tagline: '在變動情境中保持動能',
    description:
      '你可能在任務、環境或靈感變動時仍能找到前進方式，反思與分心標籤可幫助你整理出更適合的安排。',
    strengths: ['適應力高', '能處理變動', '容易產生想法', '善用反思調整'],
    watchout: '若外部刺激太多，建議先列出最常見的分心來源，再開始下一輪專注。',
    tips: [
      '開始前花 2 分鐘列出今天最可能讓你分心的事，先處理或排除它',
      '每次 session 只設定一個主要目標，其他想法記到待辦清單再說',
      '用反思標籤追蹤分心原因，看看哪個最常出現再針對處理',
    ],
  },
};

export const CONFIDENCE_LABEL: Record<'low' | 'medium' | 'high', string> = {
  low: '初步觀察',
  medium: '中等信心',
  high: '高信心',
};

// ── Distraction label map (exported for UI use) ──────────────────
export const DISTRACTION_LABEL: Record<string, string> = {
  phone:   '手機通知',
  social:  '社群媒體',
  noise:   '環境噪音',
  thought: '突然想到其他事',
  rest:    '需要休息',
  people:  '旁人打擾',
  other:   '其他',
};

// ── Session Insight Engine ────────────────────────────────────────

export interface SessionInsightInput {
  dominantType: FocusType;
  confidence: 'low' | 'medium' | 'high';
  distractionReasons: string[];  // tag IDs from reflection
  completionPercent: number;     // 0–100
  onPlan: boolean | null;        // true=yes / false=no / null=skipped or ambiguous
  moodScore: number | null;      // 1–5
  avgCompletion: number;         // from buildFocusPersonality
  avgQuality: number;
  trend: number;                 // positive = improving
}

function distractionLabel(id: string): string {
  return DISTRACTION_LABEL[id] ?? id;
}

/**
 * Returns a personalised 1–2 sentence insight based on this session's reflection
 * answers and the user's long-term focus personality.
 * Returns null when confidence === 'low' (< ~3 sessions of data).
 */
export function buildSessionInsight(input: SessionInsightInput): string | null {
  const {
    dominantType, confidence, distractionReasons,
    completionPercent, onPlan, moodScore,
    avgCompletion, trend,
  } = input;

  if (confidence === 'low') return null;

  const hasDistractions = distractionReasons.length > 0;
  const main = hasDistractions ? distractionLabel(distractionReasons[0]) : '';
  const completionHigh = completionPercent >= 80;
  const completionMid  = completionPercent >= 50 && completionPercent < 80;
  const completionLow  = completionPercent < 50;
  const aboveAvg       = completionPercent >= avgCompletion + 10;
  const belowAvg       = completionPercent <= avgCompletion - 15;
  const moodHigh       = moodScore !== null && moodScore >= 4;
  const moodLow        = moodScore !== null && moodScore <= 2;
  const didFollowPlan  = onPlan === true;
  const divergedPlan   = onPlan === false;
  const improvingTrend = trend >= 5;
  const decliningTrend = trend <= -5;

  if (dominantType === 'conscientiousness') {
    if (didFollowPlan && completionHigh && !hasDistractions)
      return '這次完全按計畫走，完成度也高——把這個節奏固定下來。';
    if (didFollowPlan && completionHigh && hasDistractions)
      return '有分心但還是完成了計畫，說明你的抗干擾能力比你以為的好。';
    if (didFollowPlan && completionMid)
      return '按計畫走到一半——下次試著把任務再拆小一步。';
    if (divergedPlan && completionHigh)
      return '這次脫離計畫但完成度不低——可能計畫太保守，或任務本身變了。';
    if (divergedPlan && completionLow && hasDistractions)
      return `計畫和執行都碰了壁。下次先排除「${main}」。`;
    if (divergedPlan && completionLow)
      return '試著把下次計畫拆成 2 個具體步驟再開始。';
    if (moodHigh && aboveAvg)
      return '今天狀態不錯，完成度超過你的平均——記下這個時段，以後優先安排。';
    if (moodLow && hasDistractions)
      return `狀態低又有分心，先處理「${main}」，下次調短一點再試。`;
    return '繼續累積紀錄，下次的洞察會更具體。';
  }

  if (dominantType === 'dominance') {
    if (completionHigh && !hasDistractions && improvingTrend)
      return `這次衝到 ${completionPercent}%，加上最近品質在上升——動能很強，保持這個節奏。`;
    if (completionHigh && hasDistractions)
      return `有干擾還是達到 ${completionPercent}%——下次先處理「${main}」，效果會更好。`;
    if (completionHigh && !hasDistractions)
      return '任務完成度高、沒什麼干擾，這次是一次乾淨的衝刺。';
    if (completionMid && didFollowPlan)
      return '照計畫走到一半——下次設一個更明確的終點，讓衝刺感更強。';
    if (completionLow && decliningTrend)
      return '最近品質在下滑，這次完成度也低——考慮縮短 session，先把動能找回來。';
    if (completionLow && moodLow && hasDistractions)
      return `這次受到不少干擾，完成度和狀態都不理想。先集中處理「${main}」再說。`;
    if (divergedPlan && aboveAvg)
      return '沒按計畫走，但完成度還是超過你的平均——說明你在壓力下也能推進。';
    return '每次 session 都在強化你的推進模式。';
  }

  if (dominantType === 'steadiness') {
    if (!hasDistractions && completionHigh && didFollowPlan)
      return '低干擾、高完成、照計畫走——記住這個環境設置，下次複製它。';
    if (!hasDistractions && completionHigh)
      return '這次沒什麼干擾，完成度也高。穩定的環境就是你的優勢。';
    if (hasDistractions && completionHigh)
      return '有些干擾但還是完成得不錯——你的節奏穩定性比干擾本身更強。';
    if (hasDistractions && completionLow)
      return `「${main}」影響了這次的節奏。你最擅長在穩定環境裡發揮，下次先把這個干擾排除。`;
    if (moodLow && belowAvg)
      return '狀態偏低、完成度也低於平均——今天可能不是強迫自己衝的時候，先恢復節奏再說。';
    if (improvingTrend && completionHigh)
      return '最近幾次品質在上升，這次也維持得不錯——你的長期節奏正在強化。';
    return '保持這個節奏，穩定是你最大的資產。';
  }

  // influence
  if (hasDistractions && completionHigh)
    return `有分心但還是完成了 ${completionPercent}%——彈性的表現。下次把「${main}」提前列進前置清單。`;
  if (completionLow && distractionReasons.length >= 3)
    return `這次有 ${distractionReasons.length} 個干擾同時出現——先挑最常出現的一個來處理，不要全部一起對付。`;
  if (!hasDistractions && completionHigh && moodHigh)
    return '沒干擾、高完成、心情好——留意今天的環境安排，以後多複製這個組合。';
  if (!hasDistractions && completionHigh)
    return '沒有干擾、完成度高——這次你的彈性找到了結構。試著把這次的任務拆法用在下一輪。';
  if (divergedPlan && completionHigh)
    return '計畫跑偏了但完成度高——你的彈性讓你找到了另一條路。注意下次能否提前預見這個偏移。';
  if (divergedPlan && completionLow)
    return '下次只設一個必須完成的小目標，其他都是加分。';
  if (completionLow && moodLow)
    return '今天可能需要的是休息而不是再一次硬撐。';
  return '繼續反思，你的適應力正在累積成型。';
}
