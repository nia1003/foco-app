import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Line as SvgLine,
  Polygon,
  Polyline,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import { useFocusEffect, useRouter } from 'expo-router';
// DotBackground and FrostCard replaced with flat #EFE8E0 / #E6E6E6 styling
import { FocoBar } from '@/components/layout/FocoBar';
import { DotBackground } from '@/components/ui/DotBackground';
import { Colors } from '@/constants/theme';
import { useAuthStore } from '@/stores/authStore';
import { FocusCalendar } from '@/components/FocusCalendar';
import { LeaderboardCard } from '@/components/stats/LeaderboardCard';
import { getSessions, getCalendarData, getTasks } from '@/services/focoService';
import { mockSessions, getMockCalendarData, mockTasks } from '@/data/mockData';
import { usePetStore } from '@/stores/petStore';
import { useSound } from '@/components/SoundProvider';
import { ShareReceiptModal } from '@/components/share/ShareReceiptModal';
import { SessionShareCard } from '@/components/share/SessionShareCard';
import { sessionRecordToShareInput } from '@/components/share/sessionShareUtils';
import { PETS } from '@/constants/pets';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useThemedStyles } from '@/hooks/useThemedStyles';
import { usePreferencesStore } from '@/stores/preferencesStore';
import {
  buildFocusPersonality,
  type FocusPersonalityConfidence,
} from '@/lib/focusPersonality';
import { CONFIDENCE_LABEL, FOCUS_PERSONALITY_COPY } from '@/lib/focusPersonalityCopy';
import {
  createCategoryChartStyles,
  createLineChartLabelStyles,
  createStatsStyles,
} from '@/styles/statsScreen.styles';
import type { DayData, FocusType, SessionRecord, Task, TaskCategory } from '@/types';

const { width: SCREEN_W } = Dimensions.get('window');
// scrollContent paddingHorizontal 18×2 + chartCard padding 22×2 = 80
const CHART_W = SCREEN_W - 80;

// scrollContent pad 18×2 + dashboardCard pad 14×2 = 64
const CHART_W_INNER = SCREEN_W - 64;

// ── DISC config ──────────────────────────────────────────────────
// ── Brand palette ─────────────────────────────────────────────
const C_BLUE   = '#B5E0FF';
const C_PURPLE = '#ECC5FE';
const C_LIME   = '#E6FF97';
const C_PINK   = '#FFC9EF';

const DISC_COLOR: Record<FocusType, string> = {
  conscientiousness: C_BLUE,
  dominance:         C_PURPLE,
  steadiness:        C_LIME,
  influence:         C_PINK,
};

// Saturated text on pastel tile backgrounds
const DISC_TEXT_COLOR: Record<FocusType, string> = {
  conscientiousness: '#1A5FA8',
  dominance:         '#7A28BC',
  steadiness:        '#4D7000',
  influence:         '#C4327F',
};

const DISC_ICON: Record<FocusType, string> = {
  dominance: '▲',
  influence: '◆',
  steadiness: '◉',
  conscientiousness: '◈',
};

const DISC_LABEL: Record<FocusType, string> = {
  dominance: FOCUS_PERSONALITY_COPY.dominance.label,
  influence: FOCUS_PERSONALITY_COPY.influence.label,
  steadiness: FOCUS_PERSONALITY_COPY.steadiness.label,
  conscientiousness: FOCUS_PERSONALITY_COPY.conscientiousness.label,
};

const DISC_SUBLABEL: Record<FocusType, string> = {
  dominance: '主導型',
  influence: '影響型',
  steadiness: '穩健型',
  conscientiousness: '謹慎型',
};

// Axes in clockwise order starting from top
const DISC_AXES: { key: FocusType; angle: number }[] = [
  { key: 'dominance', angle: -Math.PI / 2 }, // top
  { key: 'influence', angle: 0 }, // right
  { key: 'steadiness', angle: Math.PI / 2 }, // bottom
  { key: 'conscientiousness', angle: Math.PI }, // left
];

// ── Data helpers ─────────────────────────────────────────────────
type PeriodMode = 'day' | 'week' | 'month';

const WEEKLY_POINTS = 6;
const MONTHLY_POINTS = 6;
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function dayLabel(d: Date): string {
  return ['S', 'M', 'T', 'W', 'T', 'F', 'S'][d.getDay()];
}

interface DayStat {
  date: Date;
  day: string;
  hours: number;
  sessions: number;
}

function aggregateSessions(
  sessions: SessionRecord[],
  rangeStart: number,
  rangeEnd: number,
): { hours: number; sessions: number } {
  const inRange = sessions.filter((s) => {
    const t = new Date(s.ended_at).getTime();
    return t >= rangeStart && t < rangeEnd;
  });
  const totalSec = inRange.reduce((acc, s) => acc + s.actual_duration, 0);
  return {
    hours: Math.round((totalSec / 3600) * 10) / 10,
    sessions: inRange.length,
  };
}

function getDailyRange(anchorEnd: Date): Date[] {
  const end = startOfDay(anchorEnd);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(end);
    d.setDate(d.getDate() - (6 - i));
    return d;
  });
}

function getWeeklyRanges(
  anchorEnd: Date,
  count: number,
): { start: Date; end: Date }[] {
  const end = startOfDay(anchorEnd);
  return Array.from({ length: count }, (_, i) => {
    const weekEnd = new Date(end);
    weekEnd.setDate(weekEnd.getDate() - (count - 1 - i) * 7);
    const weekStart = new Date(weekEnd);
    weekStart.setDate(weekStart.getDate() - 6);
    return { start: weekStart, end: weekEnd };
  });
}

function getMonthlyRanges(
  anchorEnd: Date,
  count: number,
): { year: number; month: number }[] {
  const anchor = new Date(anchorEnd.getFullYear(), anchorEnd.getMonth(), 1);
  return Array.from({ length: count }, (_, i) => {
    const m = new Date(
      anchor.getFullYear(),
      anchor.getMonth() - (count - 1 - i),
      1,
    );
    return { year: m.getFullYear(), month: m.getMonth() };
  });
}

function buildChartStats(
  sessions: SessionRecord[],
  mode: PeriodMode,
  anchorEnd: Date,
): DayStat[] {
  if (mode === 'day') {
    return getDailyRange(anchorEnd).map((date) => {
      const dayStart = date.getTime();
      const agg = aggregateSessions(sessions, dayStart, dayStart + 86_400_000);
      return { date, day: dayLabel(date), ...agg };
    });
  }

  if (mode === 'week') {
    return getWeeklyRanges(anchorEnd, WEEKLY_POINTS).map(({ start, end }) => {
      const agg = aggregateSessions(
        sessions,
        start.getTime(),
        end.getTime() + 86_400_000,
      );
      return {
        date: end,
        day: `${start.getMonth() + 1}/${start.getDate()}`,
        ...agg,
      };
    });
  }

  return getMonthlyRanges(anchorEnd, MONTHLY_POINTS).map(({ year, month }) => {
    const start = new Date(year, month, 1);
    const end = new Date(year, month + 1, 1);
    const agg = aggregateSessions(sessions, start.getTime(), end.getTime());
    return {
      date: start,
      day: MONTHS[month],
      ...agg,
    };
  });
}

function formatChartPeriod(mode: PeriodMode, anchorEnd: Date): string {
  if (mode === 'day') {
    const days = getDailyRange(anchorEnd);
    const first = days[0];
    const last = days[6];
    return `${
      MONTHS[first.getMonth()]
    } ${first.getDate()} – ${last.getDate()}, ${last.getFullYear()}`;
  }
  if (mode === 'week') {
    const ranges = getWeeklyRanges(anchorEnd, WEEKLY_POINTS);
    const first = ranges[0].start;
    const last = ranges[ranges.length - 1].end;
    return `${
      MONTHS[first.getMonth()]
    } ${first.getDate()} – ${last.getDate()}, ${last.getFullYear()}`;
  }
  const ranges = getMonthlyRanges(anchorEnd, MONTHLY_POINTS);
  const first = ranges[0];
  const last = ranges[ranges.length - 1];
  return `${MONTHS[first.month]} ${first.year} – ${MONTHS[last.month]} ${
    last.year
  }`;
}

function shiftChartAnchor(
  anchor: Date,
  mode: PeriodMode,
  direction: -1 | 1,
): Date {
  const d = new Date(anchor);
  if (mode === 'day') d.setDate(d.getDate() + direction * 7);
  else if (mode === 'week')
    d.setDate(d.getDate() + direction * WEEKLY_POINTS * 7);
  else d.setMonth(d.getMonth() + direction * MONTHLY_POINTS);
  return d;
}

function isAnchorInFuture(anchor: Date, mode: PeriodMode): boolean {
  const today = startOfDay(new Date());
  const shifted = shiftChartAnchor(anchor, mode, 1);
  return startOfDay(shifted) > today;
}

// ── History-tab helpers ───────────────────────────────────────────
type HistoryTab = 'daily' | 'weekly';

const HOUR_SLOTS = [0, 3, 6, 9, 12, 15, 18, 21];
const WEEK_DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function buildHourlyStats(sessions: SessionRecord[], anchor: Date): DayStat[] {
  const dayStart = startOfDay(anchor);
  return HOUR_SLOTS.map((h) => {
    const slotStart = dayStart.getTime() + h * 3_600_000;
    const agg = aggregateSessions(sessions, slotStart, slotStart + 3 * 3_600_000);
    return {
      date: new Date(slotStart),
      day: String(h).padStart(2, '0'),
      ...agg,
    };
  });
}

function getMondayOf(d: Date): Date {
  const dow = d.getDay();
  const diff = dow === 0 ? -6 : 1 - dow;
  const mon = new Date(d);
  mon.setDate(mon.getDate() + diff);
  return startOfDay(mon);
}

function buildThisWeekStats(sessions: SessionRecord[], anchor: Date): DayStat[] {
  const mon = getMondayOf(anchor);
  return WEEK_DAY_LABELS.map((label, i) => {
    const dayStart = new Date(mon);
    dayStart.setDate(mon.getDate() + i);
    const agg = aggregateSessions(
      sessions,
      dayStart.getTime(),
      dayStart.getTime() + 86_400_000,
    );
    return { date: dayStart, day: label, ...agg };
  });
}

function formatHistoryPeriod(tab: HistoryTab, anchor: Date): string {
  if (tab === 'daily') {
    return `${MONTHS[anchor.getMonth()]} ${anchor.getDate()}, ${anchor.getFullYear()}`;
  }
  if (tab === 'weekly') {
    const mon = getMondayOf(anchor);
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    return `${MONTHS[mon.getMonth()]} ${mon.getDate()} – ${sun.getDate()}, ${sun.getFullYear()}`;
  }
  return `${MONTHS[anchor.getMonth()]} ${anchor.getFullYear()}`;
}

function shiftHistoryAnchor(anchor: Date, tab: HistoryTab, dir: -1 | 1): Date {
  const d = new Date(anchor);
  if (tab === 'daily') d.setDate(d.getDate() + dir);
  else if (tab === 'weekly') d.setDate(d.getDate() + dir * 7);
  else d.setMonth(d.getMonth() + dir);
  return d;
}

function isHistoryAnchorFuture(anchor: Date, tab: HistoryTab): boolean {
  const today = startOfDay(new Date());
  return startOfDay(shiftHistoryAnchor(anchor, tab, 1)) > today;
}

type DiscData = Record<FocusType, number>;

type FocusPersonalityStats = {
  discData: DiscData;
  dominant: FocusType;
  confidence: FocusPersonalityConfidence;
  reasonChips: string[];
  riskSignals: string[];
  recommendation: string;
  sessionCount: number;
  avgQuality: number;
  avgCompletion: number;
  avgInterruptions: number;
  trend: number;
};

const EMPTY_DISC_DATA: DiscData = {
  dominance: 0,
  influence: 0,
  steadiness: 0,
  conscientiousness: 0,
};

function buildLegacyDiscData(sessions: SessionRecord[]): DiscData {
  const counts: Record<FocusType, number> = {
    dominance: 0,
    influence: 0,
    steadiness: 0,
    conscientiousness: 0,
  };
  sessions.forEach((s) => {
    if (s.focus_type_result && s.focus_type_result in counts) {
      counts[s.focus_type_result]++;
    }
  });
  const total = sessions.length || 1;
  return Object.fromEntries(
    Object.entries(counts).map(([k, v]) => [k, v / total]),
  ) as DiscData;
}

function hasAggregatePersonalitySignals(sessions: SessionRecord[]): boolean {
  return sessions.some((session) =>
    typeof session.quality_score === 'number' ||
    typeof session.completion_percent === 'number' ||
    typeof session.planned_duration === 'number' ||
    typeof session.pause_total_sec === 'number' ||
    typeof session.left_app_total_sec === 'number' ||
    typeof session.mood_score === 'number' ||
    Boolean(session.distraction_reasons?.length),
  );
}

function getDominantType(data: DiscData): FocusType {
  const entries = Object.entries(data) as [FocusType, number][];
  if (entries.every(([, v]) => v === 0)) return 'steadiness';
  return entries.reduce((a, b) => (a[1] >= b[1] ? a : b))[0];
}

function buildFocusPersonalityStats(sessions: SessionRecord[]): FocusPersonalityStats {
  const ZERO_STATS = { sessionCount: 0, avgQuality: 0, avgCompletion: 0, avgInterruptions: 0, trend: 0 };

  if (!sessions.length) {
    return {
      discData: EMPTY_DISC_DATA,
      dominant: 'steadiness',
      confidence: 'low',
      reasonChips: ['尚未累積足夠 session'],
      riskSignals: [],
      recommendation: '完成幾次專注後，FOCO 會用多次 session 的 aggregate signals 產生初步觀察。',
      ...ZERO_STATS,
    };
  }

  const legacyDiscData = buildLegacyDiscData(sessions);
  if (!hasAggregatePersonalitySignals(sessions)) {
    return {
      discData: legacyDiscData,
      dominant: getDominantType(legacyDiscData),
      confidence: 'low',
      reasonChips: ['使用舊 session 分類 fallback'],
      riskSignals: ['舊資料缺少完整 tracking signals'],
      recommendation: '累積新的專注紀錄後，Stats 會改用完成可靠度、專注連續性與反思資料推導。',
      ...ZERO_STATS,
    };
  }

  const personality = buildFocusPersonality(sessions);
  return {
    discData: {
      dominance: personality.typeScores.dominance / 100,
      influence: personality.typeScores.influence / 100,
      steadiness: personality.typeScores.steadiness / 100,
      conscientiousness: personality.typeScores.conscientiousness / 100,
    },
    dominant: personality.dominantType,
    confidence: personality.confidence,
    reasonChips: personality.reasonChips,
    riskSignals: personality.riskSignals,
    recommendation: personality.recommendation,
    sessionCount: personality.sessionCount,
    avgQuality: personality.avgQuality,
    avgCompletion: personality.avgCompletion,
    avgInterruptions: personality.avgInterruptions,
    trend: personality.trend,
  };
}

type CategoryStat = {
  key: string;
  label: string;
  hours: number;
  pct: number;
  color: string;
};
type FocusGroupMode = 'category' | 'task';

const TASK_NAME_COLORS = [
  C_PURPLE, C_BLUE, C_LIME, C_PINK,
  '#D4AAFE', '#91CFFF', '#CFFF6E', '#FFAADE',
];

function resolveSessionTaskLabel(
  s: SessionRecord,
  taskMap: Map<string, Task>,
): string {
  if (s.task_id) {
    const t = taskMap.get(s.task_id);
    if (t) return t.title;
  }
  const tasksData = s.tasks;
  if (Array.isArray(tasksData) && tasksData[0]?.title)
    return tasksData[0].title;
  if (tasksData && typeof tasksData === 'object' && 'title' in tasksData) {
    return (tasksData as { title: string }).title;
  }
  return 'Free focus';
}

function normalizeTaskGroupKey(title: string): string {
  return title.trim().toLowerCase();
}

function buildCategoryFocusStats(
  sessions: SessionRecord[],
  tasks: Task[],
): CategoryStat[] {
  const taskMap = new Map(tasks.map((t) => [t.id, t]));
  let taskSec = 0;
  let dailySec = 0;
  let freeSec = 0;

  sessions.forEach((s) => {
    const sec = s.actual_duration ?? 0;
    if (!s.task_id) {
      freeSec += sec;
      return;
    }
    const cat: TaskCategory = taskMap.get(s.task_id)?.category ?? 'task';
    if (cat === 'daily') dailySec += sec;
    else taskSec += sec;
  });

  const total = taskSec + dailySec + freeSec || 1;
  return [
    {
      key: 'task',
      label: 'Task',
      hours: taskSec / 3600,
      pct: taskSec / total,
      color: C_BLUE,
    },
    {
      key: 'daily',
      label: 'Daily',
      hours: dailySec / 3600,
      pct: dailySec / total,
      color: C_PURPLE,
    },
    {
      key: 'free',
      label: 'Free focus',
      hours: freeSec / 3600,
      pct: freeSec / total,
      color: C_LIME,
    },
  ];
}

function buildTaskNameFocusStats(
  sessions: SessionRecord[],
  tasks: Task[],
): CategoryStat[] {
  const taskMap = new Map(tasks.map((t) => [t.id, t]));
  const buckets = new Map<string, { label: string; sec: number }>();

  sessions.forEach((s) => {
    const sec = s.actual_duration ?? 0;
    if (sec <= 0) return;
    const label = resolveSessionTaskLabel(s, taskMap);
    const key = normalizeTaskGroupKey(label);
    const existing = buckets.get(key);
    if (existing) {
      existing.sec += sec;
    } else {
      buckets.set(key, { label, sec });
    }
  });

  const total = [...buckets.values()].reduce((acc, b) => acc + b.sec, 0);
  if (total <= 0) return [];

  const sorted = [...buckets.entries()].sort((a, b) => b[1].sec - a[1].sec);
  const top = sorted.slice(0, 7);
  const restSec = sorted.slice(7).reduce((acc, [, b]) => acc + b.sec, 0);
  const entries =
    restSec > 0
      ? [...top, ['__other__', { label: 'Other', sec: restSec }] as const]
      : top;

  return entries.map(([key, { label, sec }], i) => ({
    key,
    label,
    hours: sec / 3600,
    pct: sec / total,
    color: TASK_NAME_COLORS[i % TASK_NAME_COLORS.length],
  }));
}

function CategoryBarChart({
  stats,
  emptyText = '尚無專注紀錄',
}: {
  stats: CategoryStat[];
  emptyText?: string;
}) {
  const catChartStyles = useThemedStyles(createCategoryChartStyles);
  if (stats.length === 0) {
    return <Text style={catChartStyles.empty}>{emptyText}</Text>;
  }
  const maxHours = Math.max(...stats.map((s) => s.hours), 0.25);
  return (
    <View style={catChartStyles.wrap}>
      {stats.map((s) => (
        <View key={s.key} style={catChartStyles.row}>
          <View style={catChartStyles.labelCol}>
            <Text style={catChartStyles.label} numberOfLines={2}>
              {s.label}
            </Text>
            <Text style={catChartStyles.sub}>
              {Math.round(s.hours * 10) / 10}h · {Math.round(s.pct * 100)}%
            </Text>
          </View>
          <View style={catChartStyles.barTrack}>
            <View
              style={[
                catChartStyles.barFill,
                {
                  width: `${Math.max(
                    (s.hours / maxHours) * 100,
                    s.hours > 0 ? 8 : 0,
                  )}%` as `${number}%`,
                  backgroundColor: s.color,
                },
              ]}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

function CategoryPieChart({
  stats,
  emptyText = '尚無專注紀錄',
}: {
  stats: CategoryStat[];
  emptyText?: string;
}) {
  const { colors } = useAppTheme();
  const nonZero = stats.filter((s) => s.pct > 0);
  const totalHours = Math.round(stats.reduce((sum, s) => sum + s.hours, 0) * 10) / 10;

  if (nonZero.length === 0) {
    return (
      <Text style={{ fontSize: 12, color: colors.inkFaint, textAlign: 'center', paddingVertical: 16 }}>
        {emptyText}
      </Text>
    );
  }

  const SIZE = 130;
  const cx = SIZE / 2;
  const cy = SIZE / 2;
  const R = 44;
  const STROKE = 18;
  // Each rounded cap protrudes STROKE/2 on both ends; add VISUAL_GAP for breathing room
  const VISUAL_GAP = 4;
  const C = 2 * Math.PI * R;

  let cumFrac = 0;
  const segments = nonZero.map((s) => {
    const dashLen = Math.max(s.pct * C - (STROKE + VISUAL_GAP), 1);
    const seg = { ...s, dashLen, rotateDeg: cumFrac * 360 - 90 };
    cumFrac += s.pct;
    return seg;
  });

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
      {/* Donut */}
      <View>
        <Svg width={SIZE} height={SIZE}>
          <Circle
            cx={cx} cy={cy} r={R}
            fill="none"
            stroke="rgba(0,0,0,0.05)"
            strokeWidth={STROKE}
          />
          {segments.map((s) => (
            <Circle
              key={s.key}
              cx={cx} cy={cy} r={R}
              fill="none"
              stroke={s.color}
              strokeWidth={STROKE}
              strokeDasharray={`${s.dashLen} ${C}`}
              strokeLinecap="round"
              transform={`rotate(${s.rotateDeg}, ${cx}, ${cy})`}
            />
          ))}
        </Svg>
        {/* Center text */}
        <View style={{
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          alignItems: 'center', justifyContent: 'center',
        }}>
          <Text style={{
            fontFamily: 'Fraunces_500Medium',
            fontSize: 22,
            fontWeight: '500',
            color: colors.ink,
            lineHeight: 24,
          }}>
            {totalHours}h
          </Text>
          <Text style={{ fontSize: 9, color: colors.inkSoft, letterSpacing: 0.5, textTransform: 'uppercase', marginTop: 2 }}>
            Total Focus
          </Text>
        </View>
      </View>

      {/* Legend */}
      <View style={{ gap: 10, flex: 1 }}>
        {stats.map((s) => (
          <View key={s.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: s.color }} />
            <Text style={{ fontSize: 12, color: colors.inkSoft, flex: 1 }}>
              {s.label}
            </Text>
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.ink }}>
              {Math.round(s.pct * 100)}%
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function sessionTimeOfDay(isoStr: string): string {
  const h = new Date(isoStr).getHours();
  if (h < 6) return '深夜';
  if (h < 12) return '早上';
  if (h < 17) return '下午';
  if (h < 21) return '傍晚';
  return '夜晚';
}

// ── Line Chart ───────────────────────────────────────────────────
function HistoryBarChart({
  chartStats,
  selectedIndex,
  onSelect,
  width = CHART_W_INNER,
}: {
  chartStats: DayStat[];
  selectedIndex: number;
  onSelect: (i: number) => void;
  width?: number;
}) {
  const { colors } = useAppTheme();
  const lcStyles = useThemedStyles(createLineChartLabelStyles);

  const n = chartStats.length;
  if (n === 0) return null;

  const W = width;
  const CHART_H = 80;
  const PAD_TOP = 20;
  const svgH = CHART_H + PAD_TOP;
  const spacing = W / n;
  const barW = spacing * 0.55;
  const barR = barW / 2;

  const MAX = Math.max(...chartStats.map((d) => d.hours), 0.1);
  const allZero = chartStats.every((d) => d.hours === 0);
  const maxIndex = allZero
    ? -1
    : chartStats.reduce((mi, d, i) => (d.hours > chartStats[mi].hours ? i : mi), 0);

  return (
    <View>
      <Svg width={W} height={svgH}>
        {chartStats.map((d, i) => {
          const bx = spacing * i + (spacing - barW) / 2;
          const rawH = (d.hours / MAX) * CHART_H;
          const bh = d.hours > 0 ? Math.max(rawH, barR * 2) : 0;
          const by = PAD_TOP + CHART_H - bh;
          const isMax = i === maxIndex;
          const isSelected = i === selectedIndex;
          const barColor = isMax ? C_LIME : 'rgba(230,255,151,0.38)';

          return (
            <React.Fragment key={i}>
              {/* Background track */}
              <Rect
                x={bx} y={PAD_TOP}
                width={barW} height={CHART_H}
                rx={barR}
                fill="rgba(0,0,0,0.05)"
                onPress={() => onSelect(i)}
              />
              {/* Value bar */}
              {bh > 0 && (
                <Rect
                  x={bx} y={by}
                  width={barW} height={bh}
                  rx={barR}
                  fill={barColor}
                  onPress={() => onSelect(i)}
                />
              )}
              {/* Tooltip — only when selected */}
              {isSelected && d.hours > 0 && (
                <SvgText
                  x={bx + barW / 2}
                  y={by - 5}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight="700"
                  fill={colors.ink}
                >
                  {`${Math.round(d.hours * 10) / 10}h`}
                </SvgText>
              )}
            </React.Fragment>
          );
        })}
      </Svg>

      {/* X-axis labels */}
      <View style={lcStyles.dayRow}>
        {chartStats.map((d, i) => (
          <TouchableOpacity
            key={i}
            style={lcStyles.dayBtn}
            onPress={() => onSelect(i)}
            activeOpacity={0.7}
          >
            <Text
              numberOfLines={1}
              style={[
                lcStyles.dayLabel,
                (i === maxIndex || i === selectedIndex) && lcStyles.dayLabelActive,
              ]}
            >
              {d.day}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

// ── Radar Chart ──────────────────────────────────────────────────
function RadarChart({ data }: { data: Record<string, number> }) {
  const SIZE = 180;
  const cx = SIZE / 2;
  const cy = SIZE / 2;
  const R = 56;

  const gridLevels = [1 / 3, 2 / 3, 1];

  const gridPolygons = gridLevels.map((level) =>
    DISC_AXES.map(({ angle }) => {
      const r = level * R;
      return `${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`;
    }).join(' '),
  );

  // Ensure at least a tiny shape even if all values are 0
  const dataPoints = DISC_AXES.map(({ key, angle }) => {
    const val = Math.max(data[key] ?? 0, 0.04);
    return {
      x: cx + val * R * Math.cos(angle),
      y: cy + val * R * Math.sin(angle),
    };
  });
  const polygonPoints = dataPoints.map((p) => `${p.x},${p.y}`).join(' ');

  // Emoji label positions (slightly beyond axis end)
  const labelR = R + 22;

  return (
    <Svg width={SIZE} height={SIZE}>
      {/* Grid rings */}
      {gridPolygons.map((pts, i) => (
        <Polygon
          key={i}
          points={pts}
          fill="none"
          stroke="rgba(20,16,28,0.08)"
          strokeWidth={1}
        />
      ))}

      {/* Axis lines */}
      {DISC_AXES.map(({ key, angle }) => (
        <SvgLine
          key={key}
          x1={cx}
          y1={cy}
          x2={cx + R * Math.cos(angle)}
          y2={cy + R * Math.sin(angle)}
          stroke="rgba(20,16,28,0.10)"
          strokeWidth={1}
        />
      ))}

      {/* Data fill */}
      <Polygon
        points={polygonPoints}
        fill="rgba(236,197,254,0.30)"
        stroke={C_PURPLE}
        strokeWidth={2}
      />

      {/* Data dots */}
      {dataPoints.map((p, i) => (
        <Circle key={i} cx={p.x} cy={p.y} r={3.5} fill={C_PURPLE} />
      ))}

      {/* Icon labels */}
      {DISC_AXES.map(({ key, angle }) => {
        const lx = cx + labelR * Math.cos(angle);
        const ly = cy + labelR * Math.sin(angle);
        return (
          <SvgText
            key={key}
            x={lx}
            y={ly + 5}
            textAnchor="middle"
            fontSize={14}
            fill={DISC_COLOR[key] ?? '#888'}
            fontWeight="600"
          >
            {DISC_ICON[key]}
          </SvgText>
        );
      })}
    </Svg>
  );
}

// ── Main Screen ──────────────────────────────────────────────────
// ── Quality helpers (mirrors SessionShareCard thresholds) ────────────
const MONO_FONT = Platform.OS === 'ios' ? 'Courier New' : 'monospace';

function sessionQualityBg(score: number): string {
  if (score >= 85) return '#E3F2FD';
  if (score >= 65) return '#FFF0F3';
  if (score >= 40) return '#E8F5E9';
  return '#FFF8E1';
}
function sessionQualityAccent(score: number): string {
  if (score >= 85) return '#5B92E5';
  if (score >= 65) return '#E87D98';
  if (score >= 40) return '#55B368';
  return '#C6A750';
}
function sessionQualityTag(score: number): string {
  if (score >= 85) return 'EXCELLENT';
  if (score >= 65) return 'STRONG';
  if (score >= 40) return 'STEADY';
  return 'BUILDING';
}

// ── Day Sessions Bottom Sheet ─────────────────────────────────────────
function DaySessionsSheet({
  visible,
  dateStr,
  sessions,
  taskMap,
  onClose,
  onSelectSession,
}: {
  visible: boolean;
  dateStr: string | null;
  sessions: SessionRecord[];
  taskMap: Map<string, Task>;
  onClose: () => void;
  onSelectSession: (s: SessionRecord) => void;
}) {
  if (!dateStr) return null;
  const [, mStr, dStr] = dateStr.split('-');
  const ML = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const heading = `${ML[Number(mStr) - 1]} ${Number(dStr)}`;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity
        style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.40)' }}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={{
            position: 'absolute', bottom: 0, left: 0, right: 0,
            backgroundColor: '#F5F1EC',
            borderTopLeftRadius: 28, borderTopRightRadius: 28,
            maxHeight: '75%', paddingBottom: 40,
          }}
        >
          {/* Drag handle */}
          <View style={{ alignItems: 'center', paddingTop: 12, marginBottom: 2 }}>
            <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(0,0,0,0.15)' }} />
          </View>
          {/* Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: '#1A1622' }}>{heading}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}>
              <Text style={{ fontSize: 26, color: '#AAA', lineHeight: 28 }}>×</Text>
            </TouchableOpacity>
          </View>

          {sessions.length === 0 ? (
            <Text style={{ textAlign: 'center', color: '#AAA', padding: 32, fontSize: 13 }}>
              這天沒有專注紀錄
            </Text>
          ) : (
            <FlatList
              data={sessions}
              keyExtractor={(s) => s.id}
              contentContainerStyle={{ paddingHorizontal: 16, gap: 10, paddingBottom: 8 }}
              renderItem={({ item: s }) => {
                const title = resolveSessionTaskLabel(s, taskMap);
                const score = s.quality_score ?? 0;
                const bg = sessionQualityBg(score);
                const accent = sessionQualityAccent(score);
                const tag = sessionQualityTag(score);
                const mins = Math.floor((s.actual_duration ?? 0) / 60);
                const dt = new Date(s.started_at ?? s.ended_at);
                const timeStr = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
                return (
                  <TouchableOpacity onPress={() => onSelectSession(s)} activeOpacity={0.82}>
                    <View style={{ backgroundColor: bg, borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 17, fontWeight: '700', color: '#1A1622', marginBottom: 3 }} numberOfLines={1}>
                          {title}
                        </Text>
                        <Text style={{ fontSize: 12, color: '#999' }}>
                          {mins > 0 ? `${mins}m` : '< 1m'} · {timeStr}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={{ fontSize: 24, fontWeight: '800', color: accent, fontFamily: MONO_FONT, lineHeight: 26 }}>
                          {score}
                        </Text>
                        <Text style={{ fontSize: 8, fontWeight: '700', color: accent, letterSpacing: 1.2, fontFamily: MONO_FONT, textTransform: 'uppercase' }}>
                          {tag}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              }}
            />
          )}
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

// ── Session Detail Modal (Two-Page Focus Card) ────────────────────────────
function SessionDetailModal({
  visible,
  session,
  petName,
  petImage,
  onClose,
}: {
  visible: boolean;
  session: SessionRecord | null;
  petName: string;
  petImage: any;
  onClose: () => void;
}) {
  const [currentPage, setCurrentPage] = useState(0);
  const SCREEN_W = Dimensions.get('window').width;

  // 每次打開卡片都回到第一頁
  useEffect(() => {
    if (visible) setCurrentPage(0);
  }, [visible]);

  if (!session) return null;
  const input = sessionRecordToShareInput(session);
  const CARD_W = SCREEN_W - 64;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)' }}>
        
        {/* 右上角關閉按鈕 */}
        <TouchableOpacity
          onPress={onClose}
          style={{ alignSelf: 'flex-end', marginTop: 60, marginRight: 24, padding: 8 }}
          hitSlop={{ top: 12, right: 12, bottom: 12, left: 12 }}
        >
          <Text style={{ fontSize: 32, fontWeight: '300', color: '#fff' }}>×</Text>
        </TouchableOpacity>

        {/* 水平翻頁 ScrollView */}
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => {
              const page = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
              setCurrentPage(page);
            }}
          >
            {/* ── 第一頁：正面 ── */}
            <View style={{ width: SCREEN_W, alignItems: 'center', justifyContent: 'center' }}>
              <SessionShareCard
                pageMode="front"
                qualityScore={input.quality_score}
                duration={input.actual_duration}
                pauses={input.pause_count}
                leftApp={input.left_app_count}
                leftAppTotalSec={session.left_app_total_sec ?? 0}
                startedAt={input.started_at}
                taskTitle={input.task_title}
                events={input.events ?? []}
                petName={petName}
                petImage={petImage}
                completionPercent={session.completion_percent ?? undefined}
                moodScore={session.mood_score ?? undefined}
                distractionReasons={(session.distraction_reasons as string[]) ?? undefined}
                cardWidth={CARD_W}
              />
            </View>

            {/* ── 第二頁：背面 ── */}
            <View style={{ width: SCREEN_W, alignItems: 'center', justifyContent: 'center' }}>
              <SessionShareCard
                pageMode="back"
                qualityScore={input.quality_score}
                duration={input.actual_duration}
                pauses={input.pause_count}
                leftApp={input.left_app_count}
                leftAppTotalSec={session.left_app_total_sec ?? 0}
                startedAt={input.started_at}
                taskTitle={input.task_title}
                events={input.events ?? []}
                petName={petName}
                petImage={petImage}
                completionPercent={session.completion_percent ?? undefined}
                moodScore={session.mood_score ?? undefined}
                distractionReasons={(session.distraction_reasons as string[]) ?? undefined}
                cardWidth={CARD_W}
              />
            </View>
          </ScrollView>
        </View>

        {/* 底部翻頁提示 (白點指示器) */}
        <View style={{ alignItems: 'center', paddingBottom: 50 }}>
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: currentPage === 0 ? '#fff' : 'rgba(255,255,255,0.3)' }} />
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: currentPage === 1 ? '#fff' : 'rgba(255,255,255,0.3)' }} />
          </View>
          <Text style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)', letterSpacing: 1 }}>
            左右滑動翻面 ↔
          </Text>
        </View>

      </View>
    </Modal>
  );
}

export default function StatsScreen() {
  const router = useRouter();
  const { screenBg } = useAppTheme();
  const styles = useThemedStyles(createStatsStyles);
  const { userId, userName, userEmail } = useAuthStore();
  const { activePet } = usePetStore();
  const { play } = useSound();
  const avatarUri = usePreferencesStore((s) => s.avatarUri);
  const displayName = userName ?? userEmail?.split('@')[0] ?? '?';
  const settingsAvatar = displayName[0]?.toUpperCase() ?? '?';

  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [summary, setSummary] = useState({
    total_focus_sec: 0,
    streak_days: 0,
    total_sessions: 0,
  });
  const [shareOpen, setShareOpen] = useState(false);
  const [selectedDayStr, setSelectedDayStr] = useState<string | null>(null);
  const [selectedSession, setSelectedSession] = useState<SessionRecord | null>(null);
  const [focusGroupMode, setFocusGroupMode] =
    useState<FocusGroupMode>('category');

  const taskMap = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  const petDef = PETS.find((p) => p.id === (activePet?.name?.toLowerCase() ?? '')) ?? PETS[0];
  const petImg = (activePet?.level ?? 0) >= 10 && petDef.upgradeImage ? petDef.upgradeImage : petDef.image;
  const petDisplayName = petDef.name ?? '小夥伴';

  const nowDate = new Date();
  const [calYear, setCalYear] = useState(nowDate.getFullYear());
  const [calMonth, setCalMonth] = useState(nowDate.getMonth() + 1);
  const [calData, setCalData] = useState<DayData[]>([]);
  const [dashboardTab, setDashboardTab] = useState<'history' | 'breakdown' | 'ranking'>('history');
  const [historyTab, setHistoryTab] = useState<HistoryTab>('weekly');
  const [historyAnchor, setHistoryAnchor] = useState(() => new Date());
  const [historySelectedIdx, setHistorySelectedIdx] = useState(6);

  useFocusEffect(useCallback(() => {
    if (!userId) {
      setSessions(mockSessions.sessions);
      setSummary(mockSessions.summary);
      const demoDone: Task = {
        id: 't-demo-today',
        user_id: 'mock-user-001',
        title: 'focus for data structure exam',
        duration_min: 50,
        status: 'done',
        created_at: new Date().toISOString(),
      };
      setTasks([
        ...mockTasks.tasks.filter((t) => t.status !== 'deleted'),
        demoDone,
      ]);
      setLoading(false);
      return;
    }
    Promise.all([getSessions(userId), getTasks(userId)])
      .then(([sessionRes, taskRes]) => {
        setSessions(sessionRes.sessions);
        setSummary(sessionRes.summary);
        setTasks(taskRes.tasks);
      })
      .catch(() => {
        setSessions(mockSessions.sessions);
        setSummary(mockSessions.summary);
        setTasks(mockTasks.tasks);
      })
      .finally(() => setLoading(false));
  }, [userId]));

  useEffect(() => {
    if (!userId) {
      setCalData(getMockCalendarData(calYear, calMonth));
      return;
    }
    getCalendarData(userId, calYear, calMonth)
      .then(setCalData)
      .catch(() => setCalData(getMockCalendarData(calYear, calMonth)));
  }, [userId, calYear, calMonth]);

  const handleMonthChange = (y: number, m: number) => {
    setCalYear(y);
    setCalMonth(m);
  };

  const historyForwardDisabled = isHistoryAnchorFuture(historyAnchor, historyTab);
  const historyPeriodLabel = formatHistoryPeriod(historyTab, historyAnchor);
  const historyStats = useMemo<DayStat[]>(() => {
    if (historyTab === 'daily') return buildHourlyStats(sessions, historyAnchor);
    return buildThisWeekStats(sessions, historyAnchor);
  }, [historyTab, historyAnchor, sessions]);

  const handleHistoryTabChange = (tab: HistoryTab) => {
    setHistoryTab(tab);
    setHistoryAnchor(new Date());
    setHistorySelectedIdx(tab === 'daily' ? HOUR_SLOTS.length - 1 : 6);
  };
  const handleHistoryBack = () =>
    setHistoryAnchor((prev) => shiftHistoryAnchor(prev, historyTab, -1));
  const handleHistoryForward = () => {
    if (!historyForwardDisabled)
      setHistoryAnchor((prev) => shiftHistoryAnchor(prev, historyTab, 1));
  };

  const [expandedTile, setExpandedTile] = useState<FocusType | null>(null);
  const handleTilePress = (key: FocusType) => {
    play('tap');
    setExpandedTile((prev) => (prev === key ? null : key));
  };

  const personalityStats = useMemo(() => buildFocusPersonalityStats(sessions), [sessions]);
  const { discData, dominant, confidence, reasonChips, riskSignals, recommendation, sessionCount: personalitySessionCount, avgQuality, avgCompletion, avgInterruptions, trend } = personalityStats;
  const dominantCopy = FOCUS_PERSONALITY_COPY[dominant];
  const dominantScore = Math.round((discData[dominant] ?? 0) * 100);
  const focusGroupStats = useMemo(
    () =>
      focusGroupMode === 'category'
        ? buildCategoryFocusStats(sessions, tasks)
        : buildTaskNameFocusStats(sessions, tasks),
    [sessions, tasks, focusGroupMode],
  );

  const totalHours = Math.round((summary.total_focus_sec / 3600) * 10) / 10;

  if (loading) {
    return (
      <View style={styles.root}>
        <DotBackground />
        <FocoBar avatar={settingsAvatar} avatarUri={avatarUri} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <DotBackground />
      <FocoBar avatar={settingsAvatar} avatarUri={avatarUri} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Stats</Text>

        {/* ── Summary row ────────────────────────────── */}
        <View style={styles.summaryRow}>
          {([
            { v: `${totalHours}h`, l: 'Total',    bg: 'rgba(236,197,254,0.40)' },
            { v: String(summary.total_sessions), l: 'Sessions', bg: 'rgba(181,224,255,0.40)' },
            { v: `${summary.streak_days}d`, l: 'Streak',   bg: 'rgba(230,255,151,0.40)' },
          ] as const).map((s, i) => (
            <View key={i} style={styles.summaryCard}>
              <View style={[styles.flatCard, { backgroundColor: s.bg }]}>
                <View style={styles.summaryInner}>
                  <Text style={styles.summaryVal}>{s.v}</Text>
                  <Text style={styles.summaryLabel}>{s.l}</Text>
                </View>
              </View>
            </View>
          ))}
        </View>

        {/* ── Main Dashboard ──────────────────────────── */}
        <View style={styles.section}>
          <View style={[styles.flatCard, { height: 320 }]}>
            <View style={styles.dashboardCard}>

              {/* Horizontal tab switcher */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.dashboardTabsRow}
                style={styles.dashboardTabsScroll}
              >
                {(
                  [
                    { key: 'history'   as const, label: 'Focus History'   },
                    { key: 'breakdown' as const, label: 'Focus Breakdown' },
                    { key: 'ranking'   as const, label: 'Ranking'         },
                  ] as const
                ).map(({ key, label }) => (
                  <TouchableOpacity
                    key={key}
                    style={[
                      styles.dashboardTab,
                      dashboardTab === key && styles.dashboardTabActive,
                    ]}
                    onPress={() => setDashboardTab(key)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.dashboardTabLabel,
                        dashboardTab === key && styles.dashboardTabLabelActive,
                      ]}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View style={{ height: 246 }}>
                {/* Focus History content */}
                {dashboardTab === 'history' && (
                  <>
                    <View style={styles.periodModes}>
                      {(
                        [
                          { key: 'daily'  as const, label: 'Daily'  },
                          { key: 'weekly' as const, label: 'Weekly' },
                        ] as const
                      ).map(({ key, label }) => (
                        <TouchableOpacity
                          key={key}
                          onPress={() => handleHistoryTabChange(key)}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.periodModeLabel,
                              historyTab === key && styles.periodModeLabelActive,
                            ]}
                          >
                            {label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <View style={styles.chartNav}>
                      <TouchableOpacity
                        onPress={handleHistoryBack}
                        style={styles.chartNavBtn}
                        activeOpacity={0.6}
                      >
                        <Text style={styles.chartNavArrow}>‹</Text>
                      </TouchableOpacity>
                      <Text style={styles.chartPeriodLabel}>{historyPeriodLabel}</Text>
                      <TouchableOpacity
                        onPress={handleHistoryForward}
                        style={styles.chartNavBtn}
                        activeOpacity={0.6}
                        disabled={historyForwardDisabled}
                      >
                        <Text
                          style={[
                            styles.chartNavArrow,
                            historyForwardDisabled && styles.chartNavArrowDisabled,
                          ]}
                        >
                          ›
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <HistoryBarChart
                      chartStats={historyStats}
                      selectedIndex={historySelectedIdx}
                      onSelect={setHistorySelectedIdx}
                      width={CHART_W_INNER}
                    />
                    {historyStats[historySelectedIdx] && (
                      <View style={styles.selectedDetail}>
                        <Text style={styles.selectedDetailText}>
                          {historyStats[historySelectedIdx].sessions} session
                          {historyStats[historySelectedIdx].sessions !== 1
                            ? 's'
                            : ''}{' '}
                          · {historyStats[historySelectedIdx].hours}h focused
                        </Text>
                      </View>
                    )}
                  </>
                )}

                {/* Focus Breakdown content */}
                {dashboardTab === 'breakdown' && (
                  <>
                    <View style={styles.periodModes}>
                      {(
                        [
                          { key: 'category' as const, label: 'Category' },
                          { key: 'task' as const, label: 'Task' },
                        ] as const
                      ).map(({ key, label }) => (
                        <TouchableOpacity
                          key={key}
                          onPress={() => {
                            play('tap');
                            setFocusGroupMode(key);
                          }}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.periodModeLabel,
                              focusGroupMode === key && styles.periodModeLabelActive,
                            ]}
                          >
                            {label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    {focusGroupMode === 'category' ? (
                      <View style={{ flex: 1, justifyContent: 'center' }}>
                        <CategoryPieChart
                          stats={focusGroupStats}
                          emptyText="No focus data yet"
                        />
                      </View>
                    ) : (
                      <ScrollView
                        style={{ flex: 1 }}
                        showsVerticalScrollIndicator={false}
                        nestedScrollEnabled
                      >
                        <CategoryBarChart
                          stats={focusGroupStats}
                          emptyText="No focus data yet"
                        />
                      </ScrollView>
                    )}
                  </>
                )}

                {/* Ranking content */}
                {dashboardTab === 'ranking' && (
                  <ScrollView
                    style={{ flex: 1 }}
                    showsVerticalScrollIndicator={false}
                    nestedScrollEnabled
                  >
                    <LeaderboardCard currentUserId={userId} useMock={!userId} embedded />
                  </ScrollView>
                )}
              </View>

            </View>
          </View>
        </View>

        {/* ── Monthly Calendar (standalone) ──────────── */}
        <View style={styles.section}>
          <View style={styles.flatCard}>
            <View style={styles.calInner}>
              <FocusCalendar
                year={calYear}
                month={calMonth}
                data={calData}
                onMonthChange={handleMonthChange}
                onDayPress={setSelectedDayStr}
              />
            </View>
          </View>
        </View>

        {/* ── Focus type breakdown ────────────────────── */}
        <View style={styles.section}>
          <View style={styles.flatCard}>
              <View style={styles.breakdownCard}>
                <View style={styles.chartTitleRow}>
                  <Text style={styles.chartTitle}>Focus type breakdown</Text>
                </View>

                {/* Dominant type row */}
                <View style={styles.dominantRow}>
                  <Text
                    style={[
                      styles.dominantEmoji,
                      { color: DISC_COLOR[dominant] ?? '#888' },
                    ]}
                  >
                    {DISC_ICON[dominant]}
                  </Text>
                  <View style={styles.dominantInfo}>
                    <Text style={styles.dominantLabel}>
                      {dominantCopy.label}
                    </Text>
                    <Text style={styles.dominantSub}>
                      {dominantCopy.tagline}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.dominantBadge,
                      {
                        backgroundColor:
                          (DISC_COLOR[dominant] ?? C_PURPLE) + '22',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dominantBadgeText,
                        { color: DISC_COLOR[dominant] ?? C_PURPLE },
                      ]}
                    >
                      {Math.round((discData[dominant] ?? 0) * 100)}% · {CONFIDENCE_LABEL[confidence]}
                    </Text>
                  </View>
                </View>
                <View style={styles.personalityScorePanel}>
                  <View style={styles.personalityScoreHeader}>
                    <Text style={styles.personalityScoreLabel}>相似度</Text>
                    <Text style={styles.personalityConfidence}>
                      {CONFIDENCE_LABEL[confidence]}
                    </Text>
                  </View>
                  <Text style={styles.personalityScoreValue}>
                    {dominantScore}%
                  </Text>
                  <Text style={styles.personalityScoreHelp}>
                    依最近多次 session 的 aggregate signals 推導，不是單次 session label
                  </Text>
                </View>
                <Text style={styles.dominantDescription}>
                  {dominantCopy.description}
                </Text>
                <View style={styles.reasonChipRow}>
                  {reasonChips.slice(0, 3).map((chip) => (
                    <View key={chip} style={styles.reasonChip}>
                      <Text style={styles.reasonChipText}>{chip}</Text>
                    </View>
                  ))}
                </View>
                <View style={styles.focusInsightBox}>
                  <Text style={styles.focusInsightLabel}>下一步</Text>
                  <Text style={styles.focusInsightText}>{recommendation}</Text>
                  {riskSignals[0] && (
                    <Text style={styles.focusInsightRisk}>{riskSignals[0]}</Text>
                  )}
                </View>

                {/* Radar chart */}
                <View style={styles.radarWrapper}>
                  <RadarChart data={discData} />
                </View>

                {/* ── Type tiles 2×2 grid ── */}
                <View style={styles.typeTilesGrid}>
                  {(['conscientiousness', 'dominance', 'steadiness', 'influence'] as FocusType[]).map((key) => {
                    const isDominant = key === dominant;
                    const copy = FOCUS_PERSONALITY_COPY[key];
                    const isOpen = expandedTile === key;
                    const tc = DISC_TEXT_COLOR[key];
                    return (
                      <TouchableOpacity
                        key={key}
                        activeOpacity={0.85}
                        onPress={() => handleTilePress(key)}
                        style={[
                          styles.typeTile,
                          { backgroundColor: DISC_COLOR[key] },
                          isDominant && styles.typeTileDominant,
                        ]}
                      >
                        <View style={styles.typeTileTopRow}>
                          <Text style={[styles.typeTileIcon, { color: tc }]}>
                            {DISC_ICON[key]}
                          </Text>
                          {isDominant && (
                            <View style={[styles.typeTileBadge, { backgroundColor: tc + '22' }]}>
                              <Text style={[styles.typeTileBadgeText, { color: tc }]}>主型</Text>
                            </View>
                          )}
                          <Text style={[styles.typeTileChevron, { color: tc + '88' }]}>
                            {isOpen ? '▲' : '▼'}
                          </Text>
                        </View>
                        <Text style={[styles.typeTileName, { color: tc }]}>{copy.label}</Text>
                        <Text
                          style={[styles.typeTileTagline, { color: tc + 'CC' }]}
                          numberOfLines={isOpen ? undefined : 2}
                        >
                          {copy.tagline}
                        </Text>

                        {isOpen && (
                          <View style={styles.typeTileExpand}>
                            <Text style={[styles.typeTileExpandLabel, { color: tc }]}>優勢</Text>
                            <Text style={[styles.typeTileExpandText, { color: tc + 'CC' }]}>
                              {copy.strengths.join('、')}
                            </Text>

                            <Text style={[styles.typeTileExpandLabel, { color: tc }]}>注意</Text>
                            <Text style={[styles.typeTileExpandText, { color: tc + 'CC' }]}>
                              {copy.watchout}
                            </Text>

                            <Text style={[styles.typeTileExpandLabel, { color: tc }]}>下次試試</Text>
                            {copy.tips.map((tip, i) => (
                              <Text key={i} style={[styles.typeTileExpandTip, { color: tc + 'DD' }]}>
                                · {tip}
                              </Text>
                            ))}

                            {isDominant && (
                              <View style={[styles.typeTileLiveStats, { borderTopColor: tc + '22' }]}>
                                <Text style={[styles.typeTileLiveStatLabel, { color: tc + '99' }]}>你的近況</Text>
                                <Text style={[styles.typeTileLiveStat, { color: tc }]}>
                                  平均品質分 {avgQuality}
                                </Text>
                                <Text style={[styles.typeTileLiveStat, { color: tc }]}>
                                  平均完成率 {avgCompletion}%
                                </Text>
                                <Text style={[styles.typeTileLiveStat, { color: tc }]}>
                                  平均中斷 {avgInterruptions} 次
                                </Text>
                                {trend >= 5 && (
                                  <Text style={[styles.typeTileLiveStat, { color: tc }]}>↑ 最近品質上升中</Text>
                                )}
                                {trend <= -5 && (
                                  <Text style={[styles.typeTileLiveStat, { color: tc }]}>↓ 最近品質略有下滑</Text>
                                )}
                              </View>
                            )}
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>

              </View>
          </View>
        </View>

        {/* ── Recent sessions ─────────────────────────── */}
        {sessions.length > 0 && (
          <View style={styles.section}>
            <View style={styles.flatCard}>
              <View style={styles.recentCard}>
                <Text style={styles.chartTitle}>Recent sessions</Text>
                {sessions.slice(0, 5).map((s) => {
                  const mins = Math.floor(s.actual_duration / 60);
                  const refTime = s.started_at ?? s.ended_at;
                  const date = new Date(s.ended_at);
                  const dateStr = `${
                    MONTHS[date.getMonth()]
                  } ${date.getDate()}`;
                  const timeOfDay = sessionTimeOfDay(refTime);
                  const tasksData = s.tasks;
                  const taskName = Array.isArray(tasksData)
                    ? tasksData[0]?.title ?? null
                    : tasksData?.title ?? null;
                  return (
                    <View key={s.id} style={styles.sessionRow}>
                      <View style={styles.sessionDot} />
                      <View style={styles.sessionInfo}>
                        <Text style={styles.sessionTitle}>
                          {taskName ?? `${mins}m focus`}
                        </Text>
                        <Text style={styles.sessionSub}>
                          {timeOfDay} · {dateStr} · {mins}m
                        </Text>
                      </View>
                      <View style={styles.sessionRight}>
                        <Text style={styles.sessionXP}>+{s.xp_earned}</Text>
                        <Text style={styles.sessionXPLabel}>XP</Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          </View>
        )}

        <TouchableOpacity
          style={styles.shareOpenBtn}
          onPress={() => {
            play('tap');
            setShareOpen(true);
          }}
          activeOpacity={0.88}
        >
          <Text style={styles.shareOpenBtnText}>Share</Text>
        </TouchableOpacity>
      </ScrollView>

      <ShareReceiptModal
        visible={shareOpen}
        onClose={() => setShareOpen(false)}
        sessions={sessions}
        tasks={tasks}
        userName={userName}
        userEmail={userEmail}
        petLevel={activePet?.level}
      />

      <DaySessionsSheet
        visible={selectedDayStr !== null}
        dateStr={selectedDayStr}
        sessions={
          selectedDayStr
            ? sessions.filter((s) => (s.ended_at ?? '').slice(0, 10) === selectedDayStr)
            : []
        }
        taskMap={taskMap}
        onClose={() => setSelectedDayStr(null)}
        onSelectSession={(s) => {
          setSelectedDayStr(null);
          setTimeout(() => setSelectedSession(s), 320);
        }}
      />

      <SessionDetailModal
        visible={selectedSession !== null}
        session={selectedSession}
        petName={petDisplayName}
        petImage={petImg}
        onClose={() => setSelectedSession(null)}
      />
    </View>
  );
}
