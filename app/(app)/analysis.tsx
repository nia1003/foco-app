/**
 * AnalysisScreen — 單次專注完成卡片
 * 以 SessionShareCard 明信片風格為視覺核心
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSound } from '@/components/SoundProvider';
import { DotBackground } from '@/components/ui/DotBackground';
import { FocoBar } from '@/components/layout/FocoBar';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useAuthStore } from '@/stores/authStore';
import { usePetStore } from '@/stores/petStore';
import { getSessions } from '@/services/focoService';
import { buildFocusPersonality } from '@/lib/focusPersonality';
import { buildSessionInsight, FOCUS_PERSONALITY_COPY } from '@/lib/focusPersonalityCopy';
import { SessionShareCard } from '@/components/share/SessionShareCard';
import { PETS } from '@/constants/pets';
import type { SessionResult, SessionEvent, SessionRecord, FocusType } from '@/types';

const TYPE_ICON: Record<FocusType, string> = {
  conscientiousness: '◈',
  dominance: '▲',
  steadiness: '◉',
  influence: '◆',
};

const { width: SCREEN_W } = Dimensions.get('window');
const CARD_W   = SCREEN_W - 32;

// ── 離開紀錄計算 (計算離開 App 的總秒數) ──────────────────
interface DepartureRecord { timeStr: string; durationSec: number }

function parseDepartures(events: SessionEvent[]): DepartureRecord[] {
  const records: DepartureRecord[] = [];
  let leftAt: number | null = null;
  for (const ev of events) {
    if (ev.type === 'left_app') {
      leftAt = ev.at;
    } else if (ev.type === 'returned' && leftAt !== null) {
      const d = new Date(leftAt);
      records.push({
        timeStr: `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}`,
        durationSec: Math.round((ev.at - leftAt) / 1000),
      });
      leftAt = null;
    }
  }
  return records;
}

// ── 主畫面 ────────────────────────────────────
export default function AnalysisScreen() {
  const { screenBg } = useAppTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { userId } = useAuthStore();
  const { result: resultStr } = useLocalSearchParams<{ result: string }>();
  const result: SessionResult & { static_pet_id?: string; completion_percent?: number; mood_score?: number; distraction_reasons?: string[]; on_plan?: boolean | null } = resultStr ? JSON.parse(resultStr) : {};
  
  const cardRef = useRef<View>(null);
  const { play } = useSound();

  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [sessionsLoaded, setSessionsLoaded] = useState(false);

  // 取得寵物資料 (傳遞給明信片)
  const { pets: allPets } = usePetStore();
  const resolvedId = result.static_pet_id || result.pet_id || 'sunion';
  const dbRecord = allPets.find(p => p.id === resolvedId);
  const targetName = dbRecord ? dbRecord.name.toLowerCase() : resolvedId.toLowerCase();
  const petDef = PETS.find(p =>
    p.id.toLowerCase() === targetName || p.name.toLowerCase() === targetName
  ) ?? PETS.find(p => p.id === 'sunion') ?? PETS[0];

  useEffect(() => {
    if (!userId) { setSessionsLoaded(true); return; }
    getSessions(userId)
      .then(({ sessions: s }) => setSessions(s))
      .catch(() => {})
      .finally(() => setSessionsLoaded(true));
  }, [userId]);

  // 取出單次專注的數據
  const qualityScore = result.quality_score ?? 0;
  const duration     = result.actual_duration ?? 0;
  const pauses       = result.pause_count ?? 0;
  const leftApp      = result.left_app_count ?? 0;
  const startedAt    = result.started_at ?? new Date().toISOString();
  const events       = result.events ?? [];
  const taskTitle    = result.task_title;

  const departures   = parseDepartures(events);
  const totalLeftSec = departures.reduce((s, d) => s + d.durationSec, 0);
  const distractionTags = (result.distraction_reasons ?? []) as string[];

  // DISC 人格分析
  const personality = sessionsLoaded && sessions.length >= 1
    ? buildFocusPersonality(sessions)
    : null;

  const sessionInsight = personality && personality.confidence !== 'low'
    ? buildSessionInsight({
        dominantType:       personality.dominantType,
        confidence:         personality.confidence,
        distractionReasons: distractionTags,
        completionPercent:  result.completion_percent  ?? 0,
        onPlan:             result.on_plan             ?? null,
        moodScore:          result.mood_score          ?? null,
        avgCompletion:      personality.avgCompletion,
        avgQuality:         personality.avgQuality,
        trend:              personality.trend,
      })
    : null;

  // 舊有的截圖分享邏輯
  const handleShare = async () => {
    try {
      // 截取 cardRef，所以分享按鈕不會被截進去
      const uri = await captureRef(cardRef, { format: 'png', quality: 1.0 });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: '分享專注紀錄' });
      } else {
        Alert.alert('無法分享', '此裝置不支援分享功能');
      }
    } catch {
      Alert.alert('錯誤', '截圖失敗，請再試一次');
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: screenBg, paddingTop: insets.top }]}>
      <DotBackground />
      <FocoBar back />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── 專注明信片 (要被截圖的範圍) ─────────────────────────── */}
        <View ref={cardRef} collapsable={false} style={{ width: CARD_W, alignSelf: 'center', borderRadius: 20, overflow: 'hidden' }}>
          <SessionShareCard 
            qualityScore={qualityScore}
            duration={duration}
            pauses={pauses}
            leftApp={leftApp}
            leftAppTotalSec={totalLeftSec}
            startedAt={startedAt}
            events={events}
            petName={petDef.name}
            petImage={petDef.image}
            taskTitle={taskTitle}
            completionPercent={result.completion_percent}
            moodScore={result.mood_score}
            distractionReasons={distractionTags}
            cardWidth={CARD_W}
            showOverlayShare={false} // 設為 false，把按鈕移到外面避免被截圖
          />
        </View>

        {/* ── 分享按鈕 (放在外面) ─────────────────────────── */}
        <TouchableOpacity
          style={styles.shareBtnOutside}
          onPress={() => { play('tap'); handleShare(); }}
          activeOpacity={0.85}
        >
          <Text style={styles.shareBtnOutsideText}>分享明信片 ↗</Text>
        </TouchableOpacity>

        {/* ── 型態洞察卡 (不變) ───────────────────────── */}
        {sessionInsight !== null && personality !== null && (
          <View style={[insightStyles.card, { width: CARD_W }]}>
            <View style={insightStyles.header}>
              <Text style={insightStyles.icon}>
                {TYPE_ICON[personality.dominantType]}
              </Text>
              <Text style={insightStyles.label}>
                {FOCUS_PERSONALITY_COPY[personality.dominantType].label} 洞察
              </Text>
            </View>
            <Text style={insightStyles.body}>{sessionInsight}</Text>
            {!!personality.riskSignals[0] && (
              <Text style={insightStyles.risk}>{personality.riskSignals[0]}</Text>
            )}
          </View>
        )}

        {/* ── 回首頁 ───────────────────────── */}
        <TouchableOpacity
          style={[styles.homeBtn, { width: CARD_W }]}
          onPress={() => { play('transition_down'); router.replace('/(app)/home'); }}
          activeOpacity={0.85}
        >
          <Text style={styles.homeBtnText}>回首頁</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const insightStyles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    marginTop: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  icon: { fontSize: 17, fontWeight: '700', color: 'rgba(0,0,0,0.65)' },
  label: {
    fontSize: 11, fontWeight: '700',
    color: 'rgba(0,0,0,0.38)',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  body: { fontSize: 14, lineHeight: 22, color: 'rgba(0,0,0,0.75)' },
  risk: {
    marginTop: 10,
    fontSize: 11, lineHeight: 16,
    color: 'rgba(0,0,0,0.38)',
  },
});

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { alignItems: 'center', paddingTop: 8, paddingHorizontal: 16 },
  
  shareBtnOutside: {
    marginTop: 16,
    width: CARD_W,
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.92)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.10,
    shadowRadius: 8,
    elevation: 3,
  },
  shareBtnOutsideText: { fontSize: 14, fontWeight: '700', color: '#111', letterSpacing: 0.3 },
  
  homeBtn: { marginTop: 12, paddingVertical: 16, alignItems: 'center' },
  homeBtnText: { fontSize: 13, color: 'rgba(255,255,255,0.38)', letterSpacing: 1 },
});