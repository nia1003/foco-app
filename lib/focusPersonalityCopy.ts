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
