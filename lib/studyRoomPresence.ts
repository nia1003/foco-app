import { resolveDisplayName } from '@/lib/displayName';
import { resolvePetSlug } from '@/lib/studyRoomPet';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

export const STUDY_ROOM_CHANNEL = 'study-room:global';
export const MAX_STUDY_ROOM_MEMBERS = 20;

export interface StudyRoomPresencePayload {
  user_id: string;
  display_name: string;
  task_title: string;
  is_anonymous: boolean;
  paused: boolean;
  pet_slug: string;
  pet_level: number;
  joined_at: string;
}

export interface StudyRoomMember {
  userId: string;
  displayName: string;
  taskTitle: string;
  paused: boolean;
  isSelf: boolean;
  isAnonymous: boolean;
  petSlug: string | null;
  petLevel: number;
}

export function buildStudyRoomPayload(input: {
  userId: string;
  userName: string | null;
  userEmail?: string | null;
  taskTitle: string | null | undefined;
  petName?: string | null;
  petLevel?: number;
  isAnonymous: boolean;
  paused: boolean;
}): StudyRoomPresencePayload {
  const title = input.taskTitle?.trim();
  const resolved = resolveDisplayName({
    authName: input.userName,
    email: input.userEmail,
  });
  const petSlug = input.isAnonymous ? '' : resolvePetSlug(input.petName);
  const petLevel = input.isAnonymous ? 0 : Math.max(1, Math.min(5, input.petLevel ?? 1));
  return {
    user_id: input.userId,
    display_name: input.isAnonymous ? 'User' : resolved,
    task_title: input.isAnonymous ? '' : (title && title.length > 0 ? title : '自由專注'),
    is_anonymous: input.isAnonymous,
    paused: input.paused,
    pet_slug: petSlug,
    pet_level: petLevel,
    joined_at: new Date().toISOString(),
  };
}

export function parseStudyRoomMembers(
  state: Record<string, unknown[]>,
  selfUserId: string,
): StudyRoomMember[] {
  const byUser = new Map<string, StudyRoomMember>();

  for (const entries of Object.values(state)) {
    if (!Array.isArray(entries)) continue;
    for (const raw of entries) {
      const p = raw as Partial<StudyRoomPresencePayload>;
      if (!p.user_id) continue;

      const isSelf = p.user_id === selfUserId;
      byUser.set(p.user_id, {
        userId: p.user_id,
        displayName: p.is_anonymous
          ? 'User'
          : (p.display_name?.trim() || 'User'),
        taskTitle: p.is_anonymous ? '' : (p.task_title?.trim() || '自由專注'),
        paused: !!p.paused,
        isSelf,
        isAnonymous: !!p.is_anonymous,
        petSlug: p.is_anonymous || !p.pet_slug?.trim() ? null : p.pet_slug.trim(),
        petLevel: p.is_anonymous ? 0 : Math.max(1, Math.min(5, Number(p.pet_level) || 1)),
      });
    }
  }

  return [...byUser.values()].sort((a, b) => {
    if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
    if (a.paused !== b.paused) return a.paused ? 1 : -1;
    return a.displayName.localeCompare(b.displayName, 'zh-Hant');
  });
}

export function countStudyRoomMembers(state: Record<string, unknown[]>): number {
  const ids = new Set<string>();
  for (const entries of Object.values(state)) {
    if (!Array.isArray(entries)) continue;
    for (const raw of entries) {
      const p = raw as Partial<StudyRoomPresencePayload>;
      if (p.user_id) ids.add(p.user_id);
    }
  }
  return ids.size;
}

export function createStudyRoomChannel(userId: string): RealtimeChannel {
  return supabase.channel(STUDY_ROOM_CHANNEL, {
    config: { presence: { key: userId } },
  });
}

export async function leaveStudyRoomChannel(channel: RealtimeChannel | null) {
  if (!channel) return;
  try {
    await channel.untrack();
  } catch {
    // ignore
  }
  await supabase.removeChannel(channel);
}
