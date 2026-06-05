import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSound } from '@/components/SoundProvider';
import { useThemedStyles } from '@/hooks/useThemedStyles';
import { formatFocusMinutes } from '@/lib/formatFocusDuration';
import { getFocusLeaderboard } from '@/services/focoService';
import { createStatsStyles } from '@/styles/statsScreen.styles';
import { useSocialPrefsStore } from '@/stores/socialPrefsStore';
import type { LeaderboardEntry, LeaderboardPeriod } from '@/types';

const MOCK_LEADERBOARD: LeaderboardEntry[] = [
  { rank: 1, user_id: 'mock-1', display_name: 'Alex', focus_seconds: 14400, focus_minutes: 240, session_count: 6, is_anonymous: false },
  { rank: 2, user_id: 'mock-2', display_name: 'User', focus_seconds: 11700, focus_minutes: 195, session_count: 5, is_anonymous: true },
  { rank: 3, user_id: 'mock-3', display_name: 'Sam', focus_seconds: 7200, focus_minutes: 120, session_count: 4, is_anonymous: false },
];

interface Props {
  currentUserId: string | null;
  useMock?: boolean;
}

export function LeaderboardCard({ currentUserId, useMock }: Props) {
  const { play } = useSound();
  const styles = useThemedStyles(createStatsStyles);
  const [period, setPeriod] = useState<LeaderboardPeriod>('week');
  const [rows, setRows] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const prefsRevision = useSocialPrefsStore((s) => s.revision);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    if (useMock) {
      setRows(MOCK_LEADERBOARD);
      setLoading(false);
      return;
    }
    try {
      const data = await getFocusLeaderboard(period);
      setRows(data);
    } catch {
      setRows([]);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [period, useMock]);

  useEffect(() => {
    void load();
  }, [load, prefsRevision]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const setPeriodAndReload = (next: LeaderboardPeriod) => {
    play('tap');
    setPeriod(next);
  };

  return (
    <View style={styles.section}>
      <View style={styles.flatCard}>
        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>排行榜</Text>
          <Text style={styles.chartSub}>依本期專注時間排序；匿名顯示為 User</Text>

          <View style={styles.leaderboardPeriodRow}>
            {(
              [
                { key: 'week' as const, label: '本週' },
                { key: 'day' as const, label: '今日' },
              ] as const
            ).map(({ key, label }) => (
              <TouchableOpacity
                key={key}
                onPress={() => setPeriodAndReload(key)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.periodModeLabel,
                    period === key && styles.periodModeLabelActive,
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {loading ? (
            <ActivityIndicator style={{ marginVertical: 24 }} />
          ) : error ? (
            <>
              <Text style={styles.leaderboardEmpty}>無法載入排行榜</Text>
              <Text style={styles.leaderboardHint}>
                請確認 Supabase 已啟用 get_focus_leaderboard RPC（migration 20260603100000）
              </Text>
            </>
          ) : rows.length === 0 ? (
            <Text style={styles.leaderboardEmpty}>本期尚無完成紀錄</Text>
          ) : (
            rows.map((row) => {
              const isSelf = !!currentUserId && row.user_id === currentUserId;
              const top = row.rank <= 3;
              return (
                <View
                  key={row.user_id}
                  style={[styles.leaderboardRow, isSelf && styles.leaderboardRowSelf]}
                >
                  <Text
                    style={[styles.leaderboardRank, top && styles.leaderboardRankTop]}
                  >
                    {row.rank}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.leaderboardName} numberOfLines={1}>
                      {row.display_name}
                      {isSelf ? '（你）' : ''}
                    </Text>
                    <Text style={styles.leaderboardMeta}>
                      {row.session_count} 次專注
                      {row.is_anonymous ? ' · 匿名' : ''}
                    </Text>
                  </View>
                  <View>
                    <Text style={styles.leaderboardXp}>
                      {formatFocusMinutes(row.focus_minutes)}
                    </Text>
                    <Text style={styles.leaderboardXpLabel}>專注</Text>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </View>
    </View>
  );
}
