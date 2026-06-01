import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSound } from '@/components/SoundProvider';
import { useAppTheme } from '@/hooks/useAppTheme';
import { BGM_TRACKS, bgmService } from '@/services/bgmService';
import {
  usePreferencesStore,
  type BgmTrackPreference,
} from '@/stores/preferencesStore';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const VOLUME_STEPS = [0.25, 0.4, 0.55, 0.7, 0.85] as const;

export function FocusBgmSheet({ visible, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { play } = useSound();
  const { colors, surfaces } = useAppTheme();
  const bgmTrack = usePreferencesStore((s) => s.bgmTrack);
  const bgmVolume = usePreferencesStore((s) => s.bgmVolume);
  const setBgmTrack = usePreferencesStore((s) => s.setBgmTrack);
  const setBgmVolume = usePreferencesStore((s) => s.setBgmVolume);

  const [selected, setSelected] = useState<BgmTrackPreference>(bgmTrack);
  const [volume, setVolume] = useState(bgmVolume);

  useEffect(() => {
    if (!visible) return;
    setSelected(bgmTrack);
    setVolume(bgmVolume);
  }, [visible, bgmTrack, bgmVolume]);

  const applyTrack = async (track: BgmTrackPreference) => {
    play('tap');
    setSelected(track);
    await setBgmTrack(track);
    if (track === 'off') {
      await bgmService.stop();
    } else {
      await bgmService.setVolume(volume);
      await bgmService.play(track);
    }
  };

  const applyVolume = async (next: number) => {
    setVolume(next);
    await setBgmVolume(next);
    await bgmService.setVolume(next);
    if (selected !== 'off') {
      await bgmService.play(selected);
    }
  };

  const nearestVolumeIndex = VOLUME_STEPS.findIndex((v) => Math.abs(v - volume) < 0.08);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View
        style={[
          styles.sheet,
          {
            paddingBottom: insets.bottom + 16,
            backgroundColor: surfaces.modalSheetBg,
            borderColor: surfaces.dividerStrong,
          },
        ]}
      >
        <Text style={[styles.title, { color: colors.ink }]}>環境音</Text>
        <Text style={[styles.sub, { color: colors.inkSoft }]}>
          選一首背景音，專注時循環播放
        </Text>

        <View style={styles.chipRow}>
          <TouchableOpacity
            style={[
              styles.chip,
              { borderColor: surfaces.dividerStrong },
              selected === 'off' && {
                backgroundColor: surfaces.ctaBg,
                borderColor: surfaces.ctaBg,
              },
            ]}
            onPress={() => applyTrack('off')}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.chipText,
                { color: colors.inkSoft },
                selected === 'off' && { color: surfaces.ctaText },
              ]}
            >
              Off
            </Text>
          </TouchableOpacity>
          {BGM_TRACKS.map((t) => {
            const active = selected === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                style={[
                  styles.chip,
                  { borderColor: surfaces.dividerStrong },
                  active && {
                    backgroundColor: surfaces.ctaBg,
                    borderColor: surfaces.ctaBg,
                  },
                ]}
                onPress={() => applyTrack(t.id)}
                activeOpacity={0.85}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: colors.inkSoft },
                    active && { color: surfaces.ctaText },
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[styles.volLabel, { color: colors.inkFaint }]}>音量</Text>
        <View style={styles.volRow}>
          <TouchableOpacity
            style={[styles.volBtn, { borderColor: surfaces.dividerStrong }]}
            onPress={() => {
              const idx = Math.max(0, (nearestVolumeIndex >= 0 ? nearestVolumeIndex : 2) - 1);
              void applyVolume(VOLUME_STEPS[idx]);
            }}
            activeOpacity={0.8}
          >
            <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '600' }}>−</Text>
          </TouchableOpacity>
          <Text style={[styles.volValue, { color: colors.ink }]}>
            {Math.round(volume * 100)}%
          </Text>
          <TouchableOpacity
            style={[styles.volBtn, { borderColor: surfaces.dividerStrong }]}
            onPress={() => {
              const idx = Math.min(
                VOLUME_STEPS.length - 1,
                (nearestVolumeIndex >= 0 ? nearestVolumeIndex : 2) + 1,
              );
              void applyVolume(VOLUME_STEPS[idx]);
            }}
            activeOpacity={0.8}
          >
            <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '600' }}>+</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.doneBtn, { backgroundColor: surfaces.ctaBg }]}
          onPress={() => {
            play('tap');
            onClose();
          }}
          activeOpacity={0.88}
        >
          <Text style={[styles.doneText, { color: surfaces.ctaText }]}>完成</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,16,28,0.35)',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  title: { fontSize: 17, fontWeight: '600', marginBottom: 4 },
  sub: { fontSize: 13, marginBottom: 16, lineHeight: 18 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 9999,
    borderWidth: 1,
  },
  chipText: { fontSize: 13, fontWeight: '600' },
  volLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  volRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    marginBottom: 20,
  },
  volBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  volValue: { fontSize: 16, fontWeight: '600', minWidth: 48, textAlign: 'center' },
  doneBtn: {
    borderRadius: 9999,
    paddingVertical: 14,
    alignItems: 'center',
  },
  doneText: { fontSize: 14, fontWeight: '700', letterSpacing: 0.3 },
});
