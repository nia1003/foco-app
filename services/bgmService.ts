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
let playGeneration = 0;

async function ensureAudioMode() {
  if (configured) return;
  await Audio.setAudioModeAsync({
    playsInSilentModeIOS: true,
    staysActiveInBackground: true,
    shouldDuckAndroid: true,
  });
  configured = true;
}

async function unloadSound(sound: Audio.Sound | null) {
  if (!sound) return;
  try {
    await sound.stopAsync();
  } catch {
    // ignore
  }
  try {
    await sound.unloadAsync();
  } catch {
    // ignore
  }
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

  /** Only one BGM instance at a time. Set restart to begin track from start. */
  async play(track: BgmTrackId, options?: { restart?: boolean }) {
    if (
      !options?.restart &&
      currentTrack === track &&
      currentSound &&
      !pausedByApp
    ) {
      return;
    }

    const generation = ++playGeneration;
    const previous = currentSound;
    currentSound = null;
    currentTrack = null;
    pausedByApp = false;
    await unloadSound(previous);

    if (generation !== playGeneration) return;

    await ensureAudioMode();
    try {
      const { sound } = await Audio.Sound.createAsync(BGM_ASSETS[track], {
        isLooping: true,
        volume,
        shouldPlay: false,
      });

      if (generation !== playGeneration) {
        await unloadSound(sound);
        return;
      }

      currentSound = sound;
      currentTrack = track;
      await sound.playAsync();
    } catch (e) {
      console.warn('[bgmService] play failed:', e);
      if (generation === playGeneration) {
        currentSound = null;
        currentTrack = null;
      }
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
    playGeneration += 1;
    const sound = currentSound;
    currentSound = null;
    currentTrack = null;
    pausedByApp = false;
    await unloadSound(sound);
  },
};
