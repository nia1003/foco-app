import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  buildStudyRoomPayload,
  countStudyRoomMembers,
  createStudyRoomChannel,
  leaveStudyRoomChannel,
  MAX_STUDY_ROOM_MEMBERS,
  parseStudyRoomMembers,
  type StudyRoomMember,
} from '@/lib/studyRoomPresence';
import { getLeaderboardSettings } from '@/services/focoService';
import { useSocialPrefsStore } from '@/stores/socialPrefsStore';

export type StudyRoomStatus = 'idle' | 'connecting' | 'live' | 'full' | 'error';

interface Options {
  userId: string | null;
  userName: string | null;
  userEmail?: string | null;
  taskTitle?: string | null;
  petName?: string | null;
  petLevel?: number;
  paused: boolean;
  enabled: boolean;
}

export function useStudyRoomPresence({
  userId,
  userName,
  userEmail,
  taskTitle,
  petName,
  petLevel,
  paused,
  enabled,
}: Options) {
  const [members, setMembers] = useState<StudyRoomMember[]>([]);
  const [status, setStatus] = useState<StudyRoomStatus>('idle');
  const channelRef = useRef<RealtimeChannel | null>(null);
  const isAnonymousRef = useRef(false);
  const isLiveRef = useRef(false);
  const leaderboardAnonymous = useSocialPrefsStore((s) => s.leaderboardAnonymous);

  const syncMembers = useCallback(
    (channel: RealtimeChannel) => {
      if (!userId) return;
      const state = channel.presenceState();
      setMembers(parseStudyRoomMembers(state, userId));
    },
    [userId],
  );

  const trackPresence = useCallback(async () => {
    const channel = channelRef.current;
    if (!channel || !userId || !isLiveRef.current) return;
    await channel.track(
      buildStudyRoomPayload({
        userId,
        userName,
        userEmail,
        taskTitle,
        petName,
        petLevel,
        isAnonymous: isAnonymousRef.current,
        paused,
      }),
    );
    syncMembers(channel);
  }, [userId, userName, userEmail, taskTitle, petName, petLevel, paused, syncMembers]);

  useEffect(() => {
    if (!enabled || !userId) {
      isLiveRef.current = false;
      setMembers([]);
      setStatus('idle');
      return;
    }

    let cancelled = false;
    const channel = createStudyRoomChannel(userId);
    channelRef.current = channel;
    setStatus('connecting');

    const onSync = () => {
      if (!cancelled) syncMembers(channel);
    };

    channel
      .on('presence', { event: 'sync' }, onSync)
      .on('presence', { event: 'join' }, onSync)
      .on('presence', { event: 'leave' }, onSync)
      .subscribe(async (subStatus) => {
        if (cancelled) return;

        if (subStatus === 'SUBSCRIBED') {
          try {
            const settings = await getLeaderboardSettings(userId);
            isAnonymousRef.current = settings.anonymous;
            useSocialPrefsStore.getState().setLeaderboardAnonymous(settings.anonymous);
          } catch {
            isAnonymousRef.current = false;
          }

          const state = channel.presenceState();
          const occupied = countStudyRoomMembers(state);
          if (occupied >= MAX_STUDY_ROOM_MEMBERS && !state[userId]) {
            isLiveRef.current = false;
            setStatus('full');
            setMembers(parseStudyRoomMembers(state, userId));
            return;
          }

          await channel.track(
            buildStudyRoomPayload({
              userId,
              userName,
              userEmail,
              taskTitle,
              petName,
              petLevel,
              isAnonymous: isAnonymousRef.current,
              paused,
            }),
          );

          isLiveRef.current = true;
          setStatus('live');
          syncMembers(channel);
          return;
        }

        if (subStatus === 'CHANNEL_ERROR' || subStatus === 'TIMED_OUT') {
          isLiveRef.current = false;
          setStatus('error');
        }
      });

    return () => {
      cancelled = true;
      isLiveRef.current = false;
      void leaveStudyRoomChannel(channel);
      channelRef.current = null;
      setMembers([]);
      setStatus('idle');
    };
    // Only re-subscribe when focus session identity changes — not on pause/task updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, userId]);

  useEffect(() => {
    if (!enabled || !userId || !isLiveRef.current) return;
    void trackPresence();
  }, [enabled, userId, paused, taskTitle, userName, userEmail, petName, petLevel, trackPresence]);

  useEffect(() => {
    if (leaderboardAnonymous === null) return;
    isAnonymousRef.current = leaderboardAnonymous;
    if (!enabled || !userId || !isLiveRef.current) return;
    void trackPresence();
  }, [leaderboardAnonymous, enabled, userId, trackPresence]);

  return {
    members,
    status,
    count: members.length,
    isLive: status === 'live',
  };
}
