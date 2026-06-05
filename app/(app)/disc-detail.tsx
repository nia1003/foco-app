/**
 * DiscDetailScreen — Focus Style Report
 *
 * Hero section: user's dominant type + their actual stats + actionable tips.
 * Bottom section: condensed cards for the other 3 types (for comparison).
 */
import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { DotBackground } from '@/components/ui/DotBackground';
import { FrostCard } from '@/components/ui/FrostCard';
import { Colors } from '@/constants/theme';
import { useSound } from '@/components/SoundProvider';
import { useAppTheme } from '@/hooks/useAppTheme';
import { FOCUS_PERSONALITY_COPY, CONFIDENCE_LABEL } from '@/lib/focusPersonalityCopy';
import type { FocusType } from '@/types';

// ── Type config ──────────────────────────────────────────────────

const TYPE_ORDER: FocusType[] = ['conscientiousness', 'dominance', 'steadiness', 'influence'];

const TYPE_ICON: Record<FocusType, string> = {
  conscientiousness: '◈',
  dominance: '▲',
  steadiness: '◉',
  influence: '◆',
};

// Pastel fill colors — match the Stats radar chart palette
const TYPE_COLOR: Record<FocusType, string> = {
  conscientiousness: '#B5E0FF', // 藍
  dominance:         '#ECC5FE', // 紫
  steadiness:        '#E6FF97', // 黃綠
  influence:         '#FFC9EF', // 粉
};

// Saturated text colors — readable on white backgrounds
const TYPE_TEXT_COLOR: Record<FocusType, string> = {
  conscientiousness: '#1A5FA8',
  dominance:         '#7A28BC',
  steadiness:        '#4D7000',
  influence:         '#C4327F',
};

// ── Helpers ──────────────────────────────────────────────────────

function parseStat(val: string | undefined, fallback = 0): number {
  const n = parseFloat(val ?? '');
  return isNaN(n) ? fallback : n;
}

function trendLabel(trend: number): { text: string; color: string; arrow: string } {
  if (trend >= 5)  return { text: '最近品質上升中',  color: '#5BAD6F', arrow: '↑' };
  if (trend <= -5) return { text: '最近品質有下滑',  color: '#E05C5C', arrow: '↓' };
  return           { text: '品質表現穩定',         color: '#8B86A0', arrow: '→' };
}

// ── Component ────────────────────────────────────────────────────

export default function DiscDetailScreen() {
  const { screenBg, colors } = useAppTheme();
  const router = useRouter();
  const { play } = useSound();

  const params = useLocalSearchParams<{
    dominant?: string;
    confidence?: string;
    sessionCount?: string;
    avgQuality?: string;
    avgCompletion?: string;
    avgInterruptions?: string;
    trend?: string;
    riskSignal?: string;
  }>();

  const dominant = (params.dominant ?? 'conscientiousness') as FocusType;
  const confidence = (params.confidence ?? 'low') as 'low' | 'medium' | 'high';
  const sessionCount = parseStat(params.sessionCount);
  const avgQuality = parseStat(params.avgQuality);
  const avgCompletion = parseStat(params.avgCompletion);
  const avgInterruptions = parseStat(params.avgInterruptions);
  const trend = parseStat(params.trend);
  const riskSignal = params.riskSignal ?? '';

  const dominantCopy = FOCUS_PERSONALITY_COPY[dominant];
  const dominantColor = TYPE_COLOR[dominant];
  const dominantTextColor = TYPE_TEXT_COLOR[dominant];
  const dominantIcon = TYPE_ICON[dominant];
  const trendInfo = trendLabel(trend);
  const hasStats = sessionCount > 0;

  const otherTypes = TYPE_ORDER.filter((t) => t !== dominant);

  return (
    <View style={[styles.root, { backgroundColor: screenBg }]}>
      <DotBackground />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => { play('tap'); router.back(); }}
          activeOpacity={0.7}
        >
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.ink }]}>專注風格報告</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >

        {/* ── Hero: User's Type ─────────────────────────────── */}
        <FrostCard radius={24} padded={false}>
          {/* Color accent bar */}
          <View style={[styles.heroAccentBar, { backgroundColor: dominantColor }]} />

          <View style={styles.heroBody}>
            {/* Type identity */}
            <View style={styles.heroTop}>
              <View style={[styles.heroIconBubble, { backgroundColor: dominantColor }]}>
                <Text style={[styles.heroIcon, { color: dominantTextColor }]}>{dominantIcon}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.heroLabelRow}>
                  <Text style={[styles.heroLabel, { color: colors.ink }]}>{dominantCopy.label}</Text>
                  <View style={[styles.confidenceBadge, { backgroundColor: dominantColor }]}>
                    <Text style={[styles.confidenceBadgeText, { color: dominantTextColor }]}>
                      {CONFIDENCE_LABEL[confidence]}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.heroEnglish, { color: colors.inkSoft }]}>
                  {dominantCopy.englishLabel} · {dominantCopy.tagline}
                </Text>
                {hasStats && (
                  <Text style={[styles.heroSessionCount, { color: colors.inkFaint }]}>
                    根據最近 {sessionCount} 次專注紀錄
                  </Text>
                )}
              </View>
            </View>

            {/* Description */}
            <Text style={[styles.heroDesc, { color: colors.inkSoft }]}>
              {dominantCopy.description}
            </Text>

            {/* Strengths */}
            <View style={styles.strengthsRow}>
              {dominantCopy.strengths.map((s) => (
                <View key={s} style={[styles.strengthChip, { backgroundColor: dominantColor }]}>
                  <Text style={[styles.strengthText, { color: dominantTextColor }]}>{s}</Text>
                </View>
              ))}
            </View>

            {/* ── Your Stats ───────────────────────────────── */}
            {hasStats && (
              <>
                <View style={[styles.statsDivider, { backgroundColor: colors.inkFaint + '30' }]} />
                <Text style={[styles.sectionLabel, { color: colors.inkFaint }]}>你的數據</Text>
                <View style={styles.statsRow}>
                  <View style={styles.statItem}>
                    <Text style={[styles.statNum, { color: colors.ink }]}>{avgQuality}</Text>
                    <Text style={[styles.statCaption, { color: colors.inkFaint }]}>品質分</Text>
                  </View>
                  <View style={[styles.statDivider, { backgroundColor: colors.inkFaint + '40' }]} />
                  <View style={styles.statItem}>
                    <Text style={[styles.statNum, { color: colors.ink }]}>{avgCompletion}%</Text>
                    <Text style={[styles.statCaption, { color: colors.inkFaint }]}>完成率</Text>
                  </View>
                  <View style={[styles.statDivider, { backgroundColor: colors.inkFaint + '40' }]} />
                  <View style={styles.statItem}>
                    <Text style={[styles.statNum, { color: colors.ink }]}>{avgInterruptions}次</Text>
                    <Text style={[styles.statCaption, { color: colors.inkFaint }]}>平均中斷</Text>
                  </View>
                </View>

                {/* Trend */}
                <View style={[styles.trendRow, { backgroundColor: trendInfo.color + '12', borderColor: trendInfo.color + '30' }]}>
                  <Text style={[styles.trendArrow, { color: trendInfo.color }]}>{trendInfo.arrow}</Text>
                  <Text style={[styles.trendText, { color: trendInfo.color }]}>{trendInfo.text}</Text>
                </View>

                {/* Risk signal */}
                {!!riskSignal && (
                  <View style={[styles.riskRow, { backgroundColor: colors.inkFaint + '10' }]}>
                    <Text style={styles.riskIcon}>⚠️</Text>
                    <Text style={[styles.riskText, { color: colors.inkSoft }]}>{riskSignal}</Text>
                  </View>
                )}
              </>
            )}

            {/* ── Watch out ──────────────────────────────── */}
            <View style={[styles.watchBox, { backgroundColor: colors.inkFaint + '10' }]}>
              <Text style={[styles.watchLabel, { color: colors.inkFaint }]}>留意</Text>
              <Text style={[styles.watchText, { color: colors.inkSoft }]}>{dominantCopy.watchout}</Text>
            </View>
          </View>
        </FrostCard>

        {/* ── Tips Card ─────────────────────────────────────── */}
        <FrostCard radius={20} padded={false}>
          <View style={styles.tipsBody}>
            <View style={styles.tipsHeader}>
              <View style={[styles.tipsIconBubble, { backgroundColor: dominantColor }]}>
                <Text style={{ fontSize: 16 }}>💡</Text>
              </View>
              <Text style={[styles.tipsSectionTitle, { color: colors.ink }]}>
                下次開始前，可以這樣做
              </Text>
            </View>
            {dominantCopy.tips.map((tip, i) => (
              <View key={i} style={styles.tipRow}>
                <View style={[styles.tipDot, { backgroundColor: dominantColor }]} />
                <Text style={[styles.tipText, { color: colors.inkSoft }]}>{tip}</Text>
              </View>
            ))}
          </View>
        </FrostCard>

        {/* ── Other Types ───────────────────────────────────── */}
        <Text style={[styles.otherTypesHeading, { color: colors.inkFaint }]}>
          其他專注風格
        </Text>

        {otherTypes.map((key) => {
          const copy = FOCUS_PERSONALITY_COPY[key];
          const color = TYPE_COLOR[key];
          const textColor = TYPE_TEXT_COLOR[key];
          const icon = TYPE_ICON[key];
          return (
            <FrostCard key={key} radius={16} padded={false}>
              <View style={styles.otherCard}>
                <View style={[styles.otherIconBubble, { backgroundColor: color }]}>
                  <Text style={[styles.otherIcon, { color: textColor }]}>{icon}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.otherLabelRow}>
                    <Text style={[styles.otherLabel, { color: colors.ink }]}>{copy.label}</Text>
                    <Text style={[styles.otherEnglish, { color: colors.inkFaint }]}>{copy.englishLabel}</Text>
                  </View>
                  <Text style={[styles.otherTagline, { color: colors.inkSoft }]}>{copy.tagline}</Text>
                  <View style={styles.otherStrengths}>
                    {copy.strengths.slice(0, 3).map((s) => (
                      <View key={s} style={[styles.otherChip, { backgroundColor: color }]}>
                        <Text style={[styles.otherChipText, { color: textColor }]}>{s}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            </FrostCard>
          );
        })}

        <View style={{ height: 48 }} />
      </ScrollView>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 12,
  },
  backBtn: {
    width: 40, height: 40,
    alignItems: 'center', justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: 'rgba(20,16,28,0.06)',
  },
  backIcon: { fontSize: 18, color: Colors.ink },
  headerTitle: {
    fontFamily: 'Fraunces_500Medium',
    fontSize: 18, fontWeight: '500',
  },

  scroll: { paddingHorizontal: 18, paddingTop: 8, gap: 14 },

  // Hero card
  heroAccentBar: { height: 4, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  heroBody: { padding: 20, gap: 14 },

  heroTop: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  heroIconBubble: {
    width: 56, height: 56, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  heroIcon: { fontSize: 26, fontWeight: '700' },
  heroLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  heroLabel: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 20, fontWeight: '700',
  },
  confidenceBadge: {
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 8,
  },
  confidenceBadgeText: { fontSize: 11, fontWeight: '700' },
  heroEnglish: { fontSize: 13, marginTop: 2 },
  heroSessionCount: { fontSize: 11, marginTop: 3 },

  heroDesc: { fontSize: 14, lineHeight: 22 },

  strengthsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  strengthChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9999 },
  strengthText: { fontSize: 12, fontWeight: '600' },

  // Stats
  statsDivider: { height: 1, marginVertical: 2 },
  sectionLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  statsRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(20,16,28,0.03)',
    borderRadius: 14, paddingVertical: 14,
  },
  statItem: { flex: 1, alignItems: 'center' },
  statNum: { fontSize: 22, fontWeight: '700' },
  statCaption: { fontSize: 11, marginTop: 2 },
  statDivider: { width: 1, height: 32 },

  trendRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: 12, borderWidth: 1,
    paddingHorizontal: 14, paddingVertical: 10,
  },
  trendArrow: { fontSize: 18, fontWeight: '700' },
  trendText: { fontSize: 14, fontWeight: '600' },

  riskRow: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    borderRadius: 12, padding: 12,
  },
  riskIcon: { fontSize: 14, marginTop: 1 },
  riskText: { flex: 1, fontSize: 13, lineHeight: 20 },

  watchBox: {
    borderRadius: 12, padding: 12,
    flexDirection: 'row', gap: 8, alignItems: 'flex-start',
  },
  watchLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, paddingTop: 2 },
  watchText: { flex: 1, fontSize: 13, lineHeight: 20 },

  // Tips card
  tipsBody: { padding: 20, gap: 14 },
  tipsHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tipsIconBubble: {
    width: 36, height: 36, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  tipsSectionTitle: {
    fontFamily: 'Fraunces_500Medium',
    fontSize: 16, fontWeight: '600', flex: 1,
  },
  tipRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  tipDot: { width: 6, height: 6, borderRadius: 3, marginTop: 7, flexShrink: 0 },
  tipText: { flex: 1, fontSize: 14, lineHeight: 22 },

  // Other types
  otherTypesHeading: {
    fontSize: 11, fontWeight: '700', letterSpacing: 0.8,
    textTransform: 'uppercase', marginTop: 6, marginBottom: -4,
  },
  otherCard: { flexDirection: 'row', gap: 14, padding: 16, alignItems: 'flex-start' },
  otherIconBubble: {
    width: 42, height: 42, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  otherIcon: { fontSize: 20, fontWeight: '700' },
  otherLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  otherLabel: { fontSize: 15, fontWeight: '700' },
  otherEnglish: { fontSize: 12 },
  otherTagline: { fontSize: 12, marginTop: 2, marginBottom: 8 },
  otherStrengths: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  otherChip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 9999 },
  otherChipText: { fontSize: 11, fontWeight: '600' },
});
