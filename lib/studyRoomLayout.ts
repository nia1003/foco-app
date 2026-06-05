import type { StudyRoomMember } from '@/lib/studyRoomPresence';

export interface StarLayout {
  member: StudyRoomMember;
  x: number;
  y: number;
  size: number;
}

export interface SkyDustStar {
  x: number;
  y: number;
  size: number;
  opacity: number;
  /** Staggered twinkle timing (stable per star). */
  twinkleDelay: number;
  twinkleDuration: number;
  opacityMin: number;
  opacityMax: number;
  variant: 'dot' | 'sparkle';
  twinkle: boolean;
}

function hashString(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Stable decorative stars for the sky background. */
export function buildSkyDust(count: number, width: number, height: number): SkyDustStar[] {
  const stars: SkyDustStar[] = [];
  for (let i = 0; i < count; i++) {
    const h = hashString(`dust-${i}`);
    const variant = h % 5 === 0 ? 'sparkle' : 'dot';
    const base = 0.12 + ((h >> 12) % 35) / 100;
    const twinkle = h % 3 !== 0;
    stars.push({
      x: (h % 10000) / 10000 * width,
      y: ((h >> 8) % 10000) / 10000 * height,
      size: variant === 'sparkle' ? 2 + (h % 3) : 1 + (h % 2),
      opacity: base,
      twinkleDelay: (h % 6000) + (i * 37) % 800,
      twinkleDuration: 900 + ((h >> 6) % 1400),
      opacityMin: base * 0.35,
      opacityMax: Math.min(base + 0.55 + (h % 20) / 100, 1),
      variant,
      twinkle,
    });
  }
  return stars;
}

/** Place each focuser as a star with stable positions per user id. */
export function layoutStudyRoomStars(
  members: StudyRoomMember[],
  width: number,
  skyTop: number,
  skyHeight: number,
): StarLayout[] {
  if (members.length === 0 || width <= 0 || skyHeight <= 0) return [];

  const paddingX = 28;
  const paddingTop = 16;
  const labelSpace = 76;
  const usableW = width - paddingX * 2;
  const usableH = Math.max(skyHeight - paddingTop - labelSpace, 120);
  const cols = Math.max(1, Math.ceil(Math.sqrt(members.length)));
  const rows = Math.ceil(members.length / cols);
  const cellW = usableW / cols;
  const cellH = usableH / rows;

  return members.map((member, index) => {
    const seed = hashString(member.userId);
    const col = index % cols;
    const row = Math.floor(index / cols);
    const jitterX = ((seed % 1000) / 1000 - 0.5) * cellW * 0.42;
    const jitterY = (((seed >> 10) % 1000) / 1000 - 0.5) * cellH * 0.35;

    const x = paddingX + col * cellW + cellW / 2 + jitterX;
    const y = skyTop + paddingTop + row * cellH + cellH * 0.38 + jitterY;

    let size = member.isSelf ? 13 : 9;
    if (member.paused) size -= 2;

    return { member, x, y, size };
  });
}

export function getStudyRoomSkyColors(isDark: boolean) {
  if (isDark) {
    return {
      gradientTop: '#050810',
      gradientBottom: '#14102a',
      dust: 'rgba(255,248,230,0.55)',
      starCore: '#fff9ee',
      starHalo: 'rgba(255,236,200,0.45)',
      selfHalo: 'rgba(201,143,168,0.75)',
      labelName: '#f5f2f8',
      labelTask: 'rgba(245,242,248,0.72)',
      labelSelf: '#e8b4c8',
      headerSub: 'rgba(245,242,248,0.55)',
      footer: 'rgba(245,242,248,0.45)',
      empty: 'rgba(245,242,248,0.55)',
      closeBg: 'rgba(48,40,60,0.65)',
      closeText: '#f5f2f8',
    };
  }

  return {
    gradientTop: '#1a2848',
    gradientBottom: '#3d3568',
    dust: 'rgba(255,255,255,0.5)',
    starCore: '#fffdf5',
    starHalo: 'rgba(255,255,255,0.4)',
    selfHalo: 'rgba(242,206,220,0.85)',
    labelName: '#ffffff',
    labelTask: 'rgba(255,255,255,0.82)',
    labelSelf: '#ffd6e8',
    headerSub: 'rgba(255,255,255,0.65)',
    footer: 'rgba(255,255,255,0.5)',
    empty: 'rgba(255,255,255,0.65)',
    closeBg: 'rgba(255,255,255,0.14)',
    closeText: '#ffffff',
  };
}
