import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { audioService } from '@/services/audioService';

const KEYS = {
  sound: '@foco/soundEnabled',
  dark: '@foco/darkMode',
  duration: '@foco/focusDurationMin',
  avatarUri: '@foco/avatarUri',
  bgmTrack: '@foco/bgmTrack',
  bgmVolume: '@foco/bgmVolume',
} as const;

export type BgmTrackPreference = 'off' | 'rain' | 'sunny' | 'fireplace';

interface PreferencesState {
  hydrated: boolean;
  soundEnabled: boolean;
  darkMode: boolean;
  focusDurationMin: number;
  avatarUri: string | null;
  bgmTrack: BgmTrackPreference;
  bgmVolume: number;

  hydrate: () => Promise<void>;
  setSoundEnabled: (v: boolean) => Promise<void>;
  setDarkMode: (v: boolean) => Promise<void>;
  setFocusDurationMin: (min: number) => Promise<void>;
  setAvatarUri: (uri: string | null) => Promise<void>;
  setBgmTrack: (track: BgmTrackPreference) => Promise<void>;
  setBgmVolume: (volume: number) => Promise<void>;
}

export const usePreferencesStore = create<PreferencesState>((set, get) => ({
  hydrated: false,
  soundEnabled: true,
  darkMode: false,
  focusDurationMin: 25,
  avatarUri: null,
  bgmTrack: 'off',
  bgmVolume: 0.55,

  hydrate: async () => {
    try {
      const pairs = await AsyncStorage.multiGet(Object.values(KEYS));
      const map = Object.fromEntries(pairs) as Record<string, string | null>;

      const soundEnabled = map[KEYS.sound] !== 'false';
      const darkMode = map[KEYS.dark] === 'true';
      const focusDurationMin = Math.min(
        120,
        Math.max(5, Number(map[KEYS.duration]) || 25),
      );
      const avatarUri = map[KEYS.avatarUri] ?? null;
      const bgmRaw = map[KEYS.bgmTrack];
      const bgmTrack: BgmTrackPreference =
        bgmRaw === 'rain' || bgmRaw === 'sunny' || bgmRaw === 'fireplace' || bgmRaw === 'off'
          ? bgmRaw
          : 'off';
      const bgmVolume = Math.max(
        0,
        Math.min(1, Number(map[KEYS.bgmVolume]) || 0.55),
      );

      audioService.setEnabled(soundEnabled);

      set({
        hydrated: true,
        soundEnabled,
        darkMode,
        focusDurationMin,
        avatarUri,
        bgmTrack,
        bgmVolume,
      });
    } catch {
      set({ hydrated: true });
    }
  },

  setSoundEnabled: async (v) => {
    audioService.setEnabled(v);
    await AsyncStorage.setItem(KEYS.sound, String(v));
    set({ soundEnabled: v });
  },

  setDarkMode: async (v) => {
    await AsyncStorage.setItem(KEYS.dark, String(v));
    set({ darkMode: v });
  },

  setFocusDurationMin: async (min) => {
    const clamped = Math.min(120, Math.max(5, Math.round(min)));
    await AsyncStorage.setItem(KEYS.duration, String(clamped));
    set({ focusDurationMin: clamped });
  },

  setAvatarUri: async (uri) => {
    if (uri) await AsyncStorage.setItem(KEYS.avatarUri, uri);
    else await AsyncStorage.removeItem(KEYS.avatarUri);
    set({ avatarUri: uri });
  },

  setBgmTrack: async (track) => {
    await AsyncStorage.setItem(KEYS.bgmTrack, track);
    set({ bgmTrack: track });
  },

  setBgmVolume: async (v) => {
    const clamped = Math.max(0, Math.min(1, v));
    await AsyncStorage.setItem(KEYS.bgmVolume, String(clamped));
    set({ bgmVolume: clamped });
  },
}));
