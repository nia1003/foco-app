import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PetRenderer } from '@/components/pets/PetRenderer';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { StudyRoomMember } from '@/lib/studyRoomPresence';
import {
  formatPetLabel,
  getPetDefForSlug,
} from '@/lib/studyRoomPet';

interface Props {
  member: StudyRoomMember;
  sky: {
    labelName: string;
    labelSelf: string;
    labelTask: string;
    closeBg: string;
    closeText: string;
  };
  onClose: () => void;
}

export function StudyRoomMemberCard({ member, sky, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { surfaces } = useAppTheme();
  const showPet = !member.isAnonymous && !!member.petSlug;
  const petDef = showPet ? getPetDefForSlug(member.petSlug) : null;

  return (
    <View style={[styles.wrap, { paddingBottom: insets.bottom + 12 }]}>
      <View style={[styles.card, { backgroundColor: surfaces.modalSheetBg }]}>
        <View style={styles.petCol}>
          {showPet && petDef ? (
            <PetRenderer
              pet={petDef}
              size={88}
              level={member.petLevel}
              force2D={!member.isSelf}
              interactive={false}
            />
          ) : (
            <View
              style={[
                styles.anonPet,
                { backgroundColor: surfaces.avatarBadge },
              ]}
            >
              <Text style={styles.anonPetText}>U</Text>
            </View>
          )}
        </View>

        <View style={styles.infoCol}>
          <Text
            style={[
              styles.name,
              { color: member.isSelf ? sky.labelSelf : sky.labelName },
            ]}
            numberOfLines={1}
          >
            {member.displayName}
            {member.isSelf ? '（你）' : ''}
          </Text>

          {showPet && petDef ? (
            <Text style={styles.petMeta}>
              {formatPetLabel(petDef)} · Lv.{member.petLevel}
            </Text>
          ) : (
            <Text style={styles.petMeta}>匿名使用者</Text>
          )}

          {member.paused ? (
            <Text style={[styles.task, { color: sky.labelTask }]}>暫停中</Text>
          ) : !member.isAnonymous && member.taskTitle ? (
            <Text style={[styles.task, { color: sky.labelTask }]} numberOfLines={2}>
              {member.taskTitle}
            </Text>
          ) : null}
        </View>

        <TouchableOpacity
          style={[styles.closeBtn, { backgroundColor: sky.closeBg }]}
          onPress={onClose}
          activeOpacity={0.85}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={[styles.closeText, { color: sky.closeText }]}>✕</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 28,
    paddingHorizontal: 16,
    zIndex: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
  },
  petCol: {
    width: 88,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anonPet: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anonPetText: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
  },
  infoCol: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
  },
  petMeta: {
    marginTop: 4,
    fontSize: 12,
    color: 'rgba(120,110,130,0.9)',
  },
  task: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 17,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
