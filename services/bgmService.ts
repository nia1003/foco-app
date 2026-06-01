import { Audio } from 'expo-av';

export type BgmTrackId = 'rain' | 'sunny' | 'fireplace';

export const BGM_TRACKS: { id: BgmTrackId; label: string }[] = [
  { id: 'rain', label: 'Rain' },
  { id: 'sunny', label: 'Sunny' },
  { id: 'fireplace', label: 'Fireplace' },
];

const BGM_ASSETS: Record<BgmTrackId, number> = {
  rain: require('../assets/sounds/rain.mp3'),
  sunny: require('../assets/sounds/sunny.mp3'),
  fireplace: require('../assets/sounds/fireplace.mp3'),
};

let configured = false;
let currentSound: Audio.Sound | null = null;
let currentTrack: BgmTrackId | null = null;
let volume = 0.55;
let pausedByApp = false;

async function ensureAudioMode() {
  if (configured) return;
  await Audio.setAudioModeAsync({
    playsInSilentModeIOS: true,
    staysActiveInBackground: true,
    shouldDuckAndroid: true,
  });
  configured = true;
}

export const bgmService = {
  getVolume() {
    return volume;
  },

  getCurrentTrack(): BgmTrackId | null {
    return currentTrack;
  },

  isPlaying(): boolean {
    return currentTrack !== null && !pausedByApp;
  },

  async setVolume(next: number) {
    volume = Math.max(0, Math.min(1, next));
    if (currentSound) {
      try {
        await currentSound.setVolumeAsync(volume);
      } catch {
        // ignore
      }
    }
  },

  async play(track: BgmTrackId) {
    if (currentTrack === track && currentSound && !pausedByApp) return;
    await bgmService.stop();
    await ensureAudioMode();
    try {
      const { sound } = await Audio.Sound.createAsync(BGM_ASSETS[track], {
        isLooping: true,
        volume,
        shouldPlay: true,
      });
      currentSound = sound;
      currentTrack = track;
      pausedByApp = false;
      await sound.playAsync();
    } catch (e) {
      console.warn('[bgmService] play failed:', e);
      currentSound = null;
      currentTrack = null;
    }
  },

  async pause() {
    if (!currentSound || pausedByApp) return;
    try {
      await currentSound.pauseAsync();
      pausedByApp = true;
    } catch {
      // ignore
    }
  },

  async resume() {
    if (!currentSound || !pausedByApp) return;
    try {
      await currentSound.playAsync();
      pausedByApp = false;
    } catch {
      // ignore
    }
  },

  async stop() {
    const sound = currentSound;
    currentSound = null;
    currentTrack = null;
    pausedByApp = false;
    if (!sound) return;
    try {
      await sound.stopAsync();
      await sound.unloadAsync();
    } catch {
      // ignore
    }
  },
};
