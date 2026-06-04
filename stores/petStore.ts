import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FocoPet } from '@/types';

const ACTIVE_PET_KEY = '@foco/activePetId';
const ONBOARDING_PET_NAME_KEY = '@foco/onboardingPetName';
const STALE_MS = 5 * 60 * 1000;

interface PetStore {
  pets: FocoPet[];
  activePetId: string | null;
  petsLastFetchedAt: number | null;
  activePet: FocoPet | null;
  setPets: (pets: FocoPet[]) => void;
  isPetsStale: () => boolean;
  setActivePet: (petId: string) => Promise<void>;
  saveOnboardingPetName: (name: string) => Promise<void>;
  applySessionResult: (petId: string, newXP: number, newLevel: number, xpNextLevel: number) => void;
  restoreActivePet: () => Promise<void>;
  reset: () => void;
}

function deriveActivePet(pets: FocoPet[], activePetId: string | null): FocoPet | null {
  if (!pets.length) return null;
  const userSelectedPet = pets.find((p) => p.id === activePetId);
  if (userSelectedPet) return userSelectedPet;
  // 找不到時預設小雞
  return pets.find((p) => p.name?.toLowerCase().trim() === 'chick') ?? pets[0];
}

export const usePetStore = create<PetStore>((set, get) => ({
  pets: [],
  activePetId: null,
  activePet: null,
  petsLastFetchedAt: null,

  isPetsStale: () => {
    const { petsLastFetchedAt } = get();
    return !petsLastFetchedAt || Date.now() - petsLastFetchedAt > STALE_MS;
  },

  setPets: (backendPets) => {
    // 1. 確保 chick 絕對被推到陣列的第 0 號位置
    const sortedPets = [...backendPets].sort((a, b) => {
      const isAChick = a.name?.toLowerCase().trim() === 'chick';
      const isBChick = b.name?.toLowerCase().trim() === 'chick';
      if (isAChick && !isBChick) return -1;
      if (!isAChick && isBChick) return 1;
      return 0;
    });

    const isFirstLoad = get().pets.length === 0;
    let currentActiveId = get().activePetId;
    
    // 2. 只要是 App 啟動後第一次載入資料庫，鎖定在小雞的 ID 
    if (isFirstLoad && sortedPets.length > 0) {
      currentActiveId = sortedPets[0].id; 
    }

    set({ 
      pets: sortedPets, 
      activePetId: currentActiveId,
      activePet: deriveActivePet(sortedPets, currentActiveId), 
      petsLastFetchedAt: Date.now() 
    });
  },

  setActivePet: async (petId) => {
    if (get().activePetId === petId) return;
    set((state) => ({
      activePetId: petId,
      activePet: deriveActivePet(state.pets, petId),
    }));
    try {
      await AsyncStorage.setItem(ACTIVE_PET_KEY, petId);
    } catch {}
  },

  saveOnboardingPetName: async (name) => {
    try {
      await AsyncStorage.setItem(ONBOARDING_PET_NAME_KEY, name);
    } catch {}
  },

  applySessionResult: (petId, newXP, newLevel, xpNextLevel) =>
    set((state) => {
      const pets = state.pets.map((p) =>
        p.id === petId
          ? { ...p, xp: newXP, level: newLevel, xp_next_level: xpNextLevel }
          : p,
      );
      return { pets, activePet: deriveActivePet(pets, state.activePetId) };
    }),

  restoreActivePet: async () => {
    // 每次重新啟動 App 時觸發：徹底清空記憶體與變數，確保不會有任何舊資料殘留
    set({ activePetId: null, activePet: null, pets: [] });
    AsyncStorage.removeItem(ACTIVE_PET_KEY).catch(() => {});
  },

  reset: () => {
    set({ pets: [], activePetId: null, activePet: null, petsLastFetchedAt: null });
    AsyncStorage.multiRemove([ACTIVE_PET_KEY, ONBOARDING_PET_NAME_KEY]).catch(() => {});
  },
}));