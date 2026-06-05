import React, { useCallback, useEffect, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  Animated,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FocusBgmSheet } from '@/components/focus/FocusBgmSheet';
import { StudyRoomSheet } from '@/components/focus/StudyRoomSheet';
import { FocoBar } from '@/components/layout/FocoBar';
import { AppBackground } from '@/components/ui/AppBackground';
import { WavyTimer } from '@/components/ui/WavyTimer';
import { useAppTheme } from '@/hooks/useAppTheme';
import { PETS } from '@/constants/pets';
import { PetRenderer } from '@/components/pets/PetRenderer';
import { useTimer } from '@/hooks/useTimer';
import { useStudyRoomPresence } from '@/hooks/useStudyRoomPresence';
import { useAuthStore } from '@/stores/authStore';
import { usePetStore } from '@/stores/petStore';
import { useSound } from '@/components/SoundProvider';
import { resolveLaunchPetId } from '@/lib/focusSession';
import { buildSessionTrackingContract } from '@/lib/sessionTracking';
import {
  cancelFocusTimerEnd,
  scheduleFocusTimerEnd,
} from '@/lib/notifications';
import { bgmService } from '@/services/bgmService';
import { usePreferencesStore, type BgmTrackPreference } from '@/stores/preferencesStore';

export default function FocusScreen() {
  const router = useRouter();
  const {
    durationMin = '25',
    taskId,
    petId: paramPetId,
    taskTitle,
    staticPetId,
  } = useLocalSearchParams<{
    durationMin?: string;
    taskId?: string;
    petId?: string;
    taskTitle?: string;
    staticPetId?: string;
  }>();
  
  const { userId, userName, userEmail } = useAuthStore();
  const { activePet: storePet, pets: allPets } = usePetStore();
  
  const resolvedPetId =
    resolveLaunchPetId({ requestedPetId: paramPetId, pets: allPets, activePet: storePet }) ??
    'unknown';
  const resolvedTaskId = taskId?.trim() ? taskId : null;
  const durationSeconds = Number(durationMin) * 60;

  const rawTargetName = (staticPetId || paramPetId || storePet?.name || 'chick').toLowerCase().trim();
  const activePetDef = PETS.find((p) => p.id === rawTargetName || p.name.toLowerCase() === rawTargetName) ?? PETS.find((p) => p.id === 'chick') ?? PETS[0];
  
  const resolvedPetRecord = allPets.find((p) => p.id === resolvedPetId) ?? storePet;

  const { play, playToggle } = useSound();
  const { screenBg, colors, surfaces } = useAppTheme();
  const bgmTrackPref = usePreferencesStore((s) => s.bgmTrack);
  const bgmVolumePref = usePreferencesStore((s) => s.bgmVolume);
  const prefsHydrated = usePreferencesStore((s) => s.hydrated);
  const setBgmTrackPref = usePreferencesStore((s) => s.setBgmTrack);
  const setBgmVolumePref = usePreferencesStore((s) => s.setBgmVolume);

  const [showQuitModal, setShowQuitModal] = React.useState(false);
  const [showBgmSheet, setShowBgmSheet] = React.useState(false);
  const [showStudyRoomSheet, setShowStudyRoomSheet] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [bgmActive, setBgmActive] = React.useState(false);
  const [sessionBgmTrack, setSessionBgmTrack] = React.useState<BgmTrackPreference | null>(null);
  const [sessionBgmVolume, setSessionBgmVolume] = React.useState<number | null>(null);
  const sessionBgmReady = sessionBgmTrack !== null && sessionBgmVolume !== null;

  const submittingRef = useRef(false);
  const floatAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const {
    phase,
    paused,
    secs,
    mm,
    ss,
    progress,
    start,
    pause,
    resume,
    skipToReflection,
    reset,
    getSnapshot,
    setTaskId,
  } = useTimer({
    durationSeconds,
    onComplete: () => handleEnd(false),
  });

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const elapsedProgress = 1 - progress;

  const studyRoom = useStudyRoomPresence({
    userId,
    userName,
    userEmail,
    taskTitle: taskTitle ?? null,
    petName: resolvedPetRecord?.name ?? activePetDef.name,
    petLevel: resolvedPetRecord?.level ?? 1,
    paused,
    enabled: phase === 'timer' && !!userId,
  });

  const runAfterNextPaint = useCallback((effect: () => void) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(effect);
      return;
    }

    setTimeout(effect, 0);
  }, []);

  const handleTimerToggle = useCallback(() => {
    if (paused) {
      resume();
      runAfterNextPaint(() => {
        playToggle(true);
        void scheduleFocusTimerEnd(secs);
        if (sessionBgmTrack !== 'off' && sessionBgmReady) void bgmService.resume();
      });
      return;
    }

    pause();
    runAfterNextPaint(() => {
      playToggle(false);
      void cancelFocusTimerEnd();
      void bgmService.pause();
    });
  }, [
    pause,
    paused,
    playToggle,
    resume,
    runAfterNextPaint,
    secs,
    sessionBgmReady,
    sessionBgmTrack,
  ]);

  useFocusEffect(
    useCallback(() => {
      setTaskId(resolvedTaskId);
      start();
      void scheduleFocusTimerEnd(durationSeconds);

      const prefs = usePreferencesStore.getState();
      if (prefs.hydrated) {
        setSessionBgmTrack(prefs.bgmTrack);
        setSessionBgmVolume(prefs.bgmVolume);
      }

      return () => {
        void cancelFocusTimerEnd();
        void bgmService.stop();
        setBgmActive(false);
        setSessionBgmTrack(null);
        setSessionBgmVolume(null);
        reset();
      };
    }, [durationSeconds, resolvedTaskId]),
  );

  useEffect(() => {
    if (!prefsHydrated || sessionBgmReady) return;
    setSessionBgmTrack(bgmTrackPref);
    setSessionBgmVolume(bgmVolumePref);
  }, [prefsHydrated, sessionBgmReady, bgmTrackPref, bgmVolumePref]);

  useEffect(() => {
    if (!sessionBgmReady || phase !== 'timer') return;
    void bgmService.setVolume(sessionBgmVolume);
  }, [sessionBgmVolume, sessionBgmReady, phase]);

  useEffect(() => {
    if (!sessionBgmReady || phase !== 'timer') return;

    let cancelled = false;
    (async () => {
      if (sessionBgmTrack === 'off') {
        await bgmService.stop();
        if (!cancelled) setBgmActive(false);
        return;
      }

      await bgmService.setVolume(sessionBgmVolume);
      await bgmService.play(sessionBgmTrack, { restart: true });
      if (cancelled) return;
      if (pausedRef.current) {
        await bgmService.pause();
        setBgmActive(false);
      } else {
        setBgmActive(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sessionBgmTrack, sessionBgmReady, phase]);

  const persistSessionBgmPrefs = useCallback(async () => {
    if (!sessionBgmReady) return;
    await setBgmTrackPref(sessionBgmTrack);
    await setBgmVolumePref(sessionBgmVolume);
  }, [sessionBgmReady, sessionBgmTrack, sessionBgmVolume, setBgmTrackPref, setBgmVolumePref]);

  useEffect(() => {
    if (!paused && phase === 'timer') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(floatAnim, {
            toValue: -10,
            duration: 2200,
            useNativeDriver: true,
          }),
          Animated.timing(floatAnim, {
            toValue: 0,
            duration: 2200,
            useNativeDriver: true,
          }),
        ]),
      ).start();
      Animated.loop(
        Animated.sequence([
          Animated.timing(scaleAnim, {
            toValue: 1.04,
            duration: 2200,
            useNativeDriver: true,
          }),
          Animated.timing(scaleAnim, {
            toValue: 1,
            duration: 2200,
            useNativeDriver: true,
          }),
        ]),
      ).start();
    } else {
      floatAnim.stopAnimation();
      floatAnim.setValue(0);
      scaleAnim.stopAnimation();
      scaleAnim.setValue(1);
    }
  }, [paused, phase]);

  const handleEnd = async (earlyStop: boolean) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    void cancelFocusTimerEnd();
    void bgmService.stop();
    setBgmActive(false);

    const snap = getSnapshot();
    const { payload, localStats, defaultCompletion } = buildSessionTrackingContract({
      snapshot: snap,
      userId,
      petId: resolvedPetId,
      oldXp: resolvedPetRecord?.xp ?? storePet?.xp ?? 0,
      earlyStop,
      taskTitle,
    });

    router.replace({
      pathname: '/(app)/reflection',
      params: {
        payloadJson: JSON.stringify(payload),
        localStatsJson: JSON.stringify(localStats),
        defaultCompletion: String(defaultCompletion),
      },
    });

    submittingRef.current = false;
    setSubmitting(false);
  };

  return (
    <View style={[styles.root, { backgroundColor: screenBg }]}>
      <AppBackground />
      <FocoBar />

      <View style={styles.content}>
        <View style={styles.header}>
          <View style={styles.headerTopRow}>
            <View style={styles.headerSpacer} />
            <View style={styles.headerActions}>
              <TouchableOpacity
                style={[
                  styles.headerIconBtn,
                  {
                    borderColor: surfaces.dividerStrong,
                    backgroundColor: studyRoom.isLive
                      ? surfaces.ctaBg
                      : 'rgba(255,255,255,0.5)',
                  },
                ]}
                onPress={() => {
                  play('tap');
                  setShowStudyRoomSheet(true);
                }}
                disabled={submitting}
                activeOpacity={0.85}
                accessibilityLabel="自習室"
              >
                <Text
                  style={[
                    styles.headerIconBtnText,
                    {
                      color: studyRoom.isLive ? surfaces.ctaText : colors.inkSoft,
                    },
                  ]}
                >
                  👥
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.headerIconBtn,
                  {
                    borderColor: surfaces.dividerStrong,
                    backgroundColor: bgmActive
                      ? surfaces.ctaBg
                      : 'rgba(255,255,255,0.5)',
                  },
                ]}
                onPress={() => {
                  play('tap');
                  setShowBgmSheet(true);
                }}
                disabled={submitting}
                activeOpacity={0.85}
                accessibilityLabel="環境音"
              >
                <Text
                  style={[
                    styles.headerIconBtnText,
                    { color: bgmActive ? surfaces.ctaText : colors.inkSoft },
                  ]}
                >
                  ♪
                </Text>
              </TouchableOpacity>
            </View>
          </View>
          <Text style={[styles.headerTitle, { color: colors.inkSoft }]}>
            Flow State · {durationMin}m
          </Text>
          {taskTitle ? (
            <Text style={[styles.taskName, { color: colors.ink }]}>{taskTitle}</Text>
          ) : null}
        </View>

        <View style={styles.petArea}>
          <WavyTimer
            progress={elapsedProgress}
            timeLabel={`${mm}:${ss}`}
            caption={paused ? 'PAUSED' : undefined}
            size={320}
          >
            <Animated.View
              style={{
                transform: [{ translateY: floatAnim }, { scale: scaleAnim }],
              }}
            >
              <PetRenderer pet={activePetDef} size={200} scaleMultiplier={2.5} />
            </Animated.View>
          </WavyTimer>
        </View>

        <View style={styles.controls}>
          <TouchableOpacity
            style={[styles.controlBtn, submitting && styles.controlBtnDisabled]}
            onPress={() => {
              play('tap');
              setShowQuitModal(true);
            }}
            disabled={submitting}
            activeOpacity={0.75}
          >
            <Text style={[styles.controlIcon, { color: colors.inkSoft }]}>✕</Text>
            <Text style={[styles.controlLabel, { color: colors.inkFaint }]}>Quit</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.mainBtn,
              {
                backgroundColor: surfaces.ctaBg,
                shadowColor: surfaces.shadowColor,
              },
              paused && { opacity: 0.9 },
              submitting && { opacity: 0.65 },
            ]}
            onPress={handleTimerToggle}
            disabled={submitting}
            activeOpacity={0.85}
          >
            <Text style={[styles.mainBtnText, { color: surfaces.ctaText }]}>
              {paused ? '▶ Resume' : '⏸︎ Pause'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.controlBtn, submitting && styles.controlBtnDisabled]}
            onPress={() => {
              play('transition_up');
              handleEnd(false);
            }}
            disabled={submitting}
            activeOpacity={0.75}
          >
            <Text style={[styles.controlIcon, { color: colors.inkSoft }]}>✓</Text>
            <Text style={[styles.controlLabel, { color: colors.inkFaint }]}>Done</Text>
          </TouchableOpacity>
        </View>
        {submitting ? <Text style={[styles.savingText, { color: colors.inkFaint }]}>Saving session...</Text> : null}
      </View>

      <Modal visible={showQuitModal} transparent animationType="fade">
        <View
          style={[
            styles.modalOverlay,
            { backgroundColor: surfaces.modalBackdrop },
          ]}
        >
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: surfaces.modalSheetBg,
                borderColor: surfaces.dividerStrong,
              },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.ink }]}>提前結束？</Text>
            <Text style={[styles.modalSub, { color: colors.inkSoft }]}>放棄會影響你的 DISC 分析結果。</Text>
            <TouchableOpacity
              style={styles.modalQuitBtn}
              onPress={() => {
                play('transition_down');
                setShowQuitModal(false);
                skipToReflection();
                handleEnd(true);
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.modalQuitText}>確定放棄</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.modalKeepBtn}
              onPress={() => {
                play('tap');
                setShowQuitModal(false);
              }}
              activeOpacity={0.7}
            >
              <Text style={[styles.modalKeepText, { color: colors.inkSoft }]}>繼續專注</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <StudyRoomSheet
        visible={showStudyRoomSheet}
        onClose={() => setShowStudyRoomSheet(false)}
        members={studyRoom.members}
        status={studyRoom.status}
        requiresLogin={!userId}
      />

      <FocusBgmSheet
        visible={showBgmSheet}
        track={sessionBgmTrack ?? bgmTrackPref}
        volume={sessionBgmVolume ?? bgmVolumePref}
        onTrackChange={setSessionBgmTrack}
        onVolumeChange={setSessionBgmVolume}
        onClose={() => {
          setShowBgmSheet(false);
          void persistSessionBgmPrefs();
          setBgmActive(sessionBgmTrack !== 'off' && sessionBgmTrack !== null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flex: 1, paddingBottom: 90 },
  header: {
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 6,
  },
  headerTopRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    minHeight: 36,
  },
  headerSpacer: { flex: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconBtnText: { fontSize: 17, fontWeight: '600' },
  headerTitle: { fontSize: 15, fontWeight: '600' },
  taskName: {
    fontFamily: 'Fraunces_500Medium',
    fontSize: 28,
    fontWeight: '500',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  petArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 36,
    paddingVertical: 20,
  },
  controlBtn: { alignItems: 'center', gap: 4 },
  controlBtnDisabled: { opacity: 0.45 },
  controlIcon: { fontSize: 22 },
  controlLabel: { fontSize: 11, letterSpacing: 0.5 },
  savingText: {
    marginTop: -10,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
  },
  mainBtn: {
    paddingHorizontal: 40,
    paddingVertical: 16,
    borderRadius: 9999,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 6,
  },
  mainBtnText: { fontSize: 16, fontWeight: '700', letterSpacing: 0.5 },
  modalOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    borderRadius: 28,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 12,
    overflow: 'hidden',
  },
  modalTitle: {
    fontFamily: 'Fraunces_500Medium',
    fontSize: 22,
    fontWeight: '500',
    marginBottom: 10,
  },
  modalSub: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  modalQuitBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 9999,
    backgroundColor: 'rgba(236,197,254,0.40)',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalQuitText: { fontSize: 14, fontWeight: '700', color: '#7B5EA7' },
  modalKeepBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 9999,
    alignItems: 'center',
  },
  modalKeepText: { fontSize: 14, fontWeight: '600' },
});