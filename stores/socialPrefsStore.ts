import { create } from 'zustand';

interface SocialPrefsState {
  /** null = not loaded yet */
  leaderboardAnonymous: boolean | null;
  revision: number;
  setLeaderboardAnonymous: (anonymous: boolean) => void;
}

export const useSocialPrefsStore = create<SocialPrefsState>((set) => ({
  leaderboardAnonymous: null,
  revision: 0,
  setLeaderboardAnonymous: (anonymous) => {
    set((state) => {
      if (state.leaderboardAnonymous === anonymous) return state;
      return {
        leaderboardAnonymous: anonymous,
        revision: state.revision + 1,
      };
    });
  },
}));
