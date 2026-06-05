import React, { useMemo, useState } from 'react';
import {
  Dimensions,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSound } from '@/components/SoundProvider';
import { StudyRoomMemberCard } from '@/components/focus/StudyRoomMemberCard';
import { SparkleGlyph, TwinkleWrap } from '@/components/focus/TwinkleStar';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { StudyRoomMember } from '@/lib/studyRoomPresence';
import { MAX_STUDY_ROOM_MEMBERS } from '@/lib/studyRoomPresence';
import {
  buildSkyDust,
  getStudyRoomSkyColors,
  layoutStudyRoomStars,
  type SkyDustStar,
} from '@/lib/studyRoomLayout';
import type { StudyRoomStatus } from '@/hooks/useStudyRoomPresence';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const SKY_TOP = 88;
const DUST_COUNT = 110;

interface Props {
  visible: boolean;
  onClose: () => void;
  members: StudyRoomMember[];
  status: StudyRoomStatus;
  requiresLogin?: boolean;
}

function SkyDustDot({
  dot,
  color,
}: {
  dot: SkyDustStar;
  color: string;
}) {
  const body =
    dot.variant === 'sparkle' ? (
      <SparkleGlyph size={dot.size + 1} color={color} />
    ) : (
      <View
        style={{
          width: dot.size,
          height: dot.size,
          borderRadius: dot.size,
          backgroundColor: color,
        }}
      />
    );

  if (!dot.twinkle) {
    return (
      <View
        style={[
          styles.dust,
          { left: dot.x, top: dot.y, opacity: dot.opacity },
        ]}
      >
        {body}
      </View>
    );
  }

  return (
    <View style={[styles.dust, { left: dot.x, top: dot.y }]}>
      <TwinkleWrap
        seed={dot.twinkleDelay}
        minOpacity={dot.opacityMin}
        maxOpacity={dot.opacityMax}
        delayMs={dot.twinkleDelay}
        durationMs={dot.twinkleDuration}
      >
        {body}
      </TwinkleWrap>
    </View>
  );
}

function FocusStar({
  layout,
  sky,
  onPress,
}: {
  layout: ReturnType<typeof layoutStudyRoomStars>[number];
  sky: ReturnType<typeof getStudyRoomSkyColors>;
  onPress: () => void;
}) {
  const { member, x, y, size } = layout;
  const halo = member.isSelf ? sky.selfHalo : sky.starHalo;
  const core = member.isSelf ? sky.labelSelf : sky.starCore;
  const dimmed = member.paused;
  const seed = layout.member.userId.length * 97;

  const starVisual = (
    <View style={styles.starCoreWrap}>
      <TwinkleWrap
        seed={seed}
        minOpacity={dimmed ? 0.25 : 0.55}
        maxOpacity={dimmed ? 0.4 : member.isSelf ? 1 : 0.92}
        delayMs={800 + (seed % 2000)}
        durationMs={member.isSelf ? 1600 : 1100}
        active={!dimmed}
      >
        <View
          style={[
            styles.starHalo,
            {
              width: size * 4.8,
              height: size * 4.8,
              borderRadius: size * 2.4,
              backgroundColor: halo,
            },
          ]}
        />
      </TwinkleWrap>

      <View
        style={[
          styles.starCore,
          {
            width: size * 2,
            height: size * 2,
            borderRadius: size,
            backgroundColor: core,
            shadowColor: core,
          },
        ]}
      />
      <SparkleGlyph size={size * 0.9} color={core} />

      {member.isSelf && (
        <View
          style={[
            styles.selfRing,
            {
              width: size * 3.6,
              height: size * 3.6,
              borderRadius: size * 1.8,
              borderColor: sky.selfHalo,
            },
          ]}
        />
      )}
    </View>
  );

  return (
    <Pressable
      style={[
        styles.starAnchor,
        {
          left: x - 60,
          top: y - size,
          opacity: dimmed ? 0.5 : 1,
          width: 120,
        },
      ]}
      onPress={onPress}
      hitSlop={12}
    >
      {starVisual}

      <Text
        style={[
          styles.starName,
          { color: member.isSelf ? sky.labelSelf : sky.labelName },
        ]}
        numberOfLines={1}
      >
        {member.displayName}
        {member.isSelf ? '（你）' : ''}
      </Text>
      {!member.isAnonymous && member.taskTitle ? (
        <Text style={[styles.starTask, { color: sky.labelTask }]} numberOfLines={2}>
          {dimmed ? '暫停中' : member.taskTitle}
        </Text>
      ) : null}
    </Pressable>
  );
}

export function StudyRoomSheet({
  visible,
  onClose,
  members,
  status,
  requiresLogin,
}: Props) {
  const insets = useSafeAreaInsets();
  const { play } = useSound();
  const { isDark } = useAppTheme();
  const sky = getStudyRoomSkyColors(isDark);
  const [selectedMember, setSelectedMember] = useState<StudyRoomMember | null>(null);

  const skyHeight = SCREEN_H - SKY_TOP - insets.bottom - 56;
  const dust = useMemo(
    () => buildSkyDust(DUST_COUNT, SCREEN_W, SCREEN_H),
    [],
  );
  const starLayouts = useMemo(
    () => layoutStudyRoomStars(members, SCREEN_W, SKY_TOP, skyHeight),
    [members, skyHeight],
  );

  const activeCount = members.filter((m) => !m.paused).length;

  const emptyMessage = (() => {
    if (requiresLogin) return '登入後即可加入自習室';
    if (status === 'connecting') return '連線中…';
    if (status === 'full') {
      return `自習室已滿（最多 ${MAX_STUDY_ROOM_MEMBERS} 人），稍後再試`;
    }
    if (status === 'error') {
      return '無法連線，請確認網路或 Supabase Realtime 已啟用';
    }
    if (members.length === 0) return '你是這片夜空的第一顆星';
    return null;
  })();

  return (
    <Modal
      visible={visible}
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
      onShow={() => setSelectedMember(null)}
    >
      <LinearGradient
        colors={[sky.gradientTop, sky.gradientBottom]}
        style={styles.sky}
      >
        {dust.map((dot, i) => (
          <SkyDustDot key={`dust-${i}`} dot={dot} color={sky.dust} />
        ))}

        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <Text style={[styles.title, { color: sky.labelName }]}>自習室</Text>
          <Text style={[styles.sub, { color: sky.headerSub }]}>
            專注中的每個人，都是天空裡的一顆星
          </Text>
          <TouchableOpacity
            style={[styles.closeBtn, { backgroundColor: sky.closeBg }]}
            onPress={() => {
              play('tap');
              onClose();
            }}
            activeOpacity={0.85}
          >
            <Text style={[styles.closeText, { color: sky.closeText }]}>
              返回專注
            </Text>
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.constellation,
            { height: skyHeight },
            emptyMessage && styles.constellationEmpty,
          ]}
        >
          {emptyMessage ? (
            <Text style={[styles.empty, { color: sky.empty }]}>{emptyMessage}</Text>
          ) : (
            starLayouts.map((layout) => (
              <FocusStar
                key={layout.member.userId}
                layout={layout}
                sky={sky}
                onPress={() => {
                  play('tap');
                  setSelectedMember(layout.member);
                }}
              />
            ))
          )}
        </View>

        {!requiresLogin && status === 'live' && members.length > 0 && !selectedMember && (
          <Text
            style={[
              styles.footer,
              { color: sky.footer, paddingBottom: insets.bottom + 12 },
            ]}
          >
            {activeCount} 人專注中 · 共 {members.length} 顆星 · 點星星看寵物
          </Text>
        )}

        {selectedMember ? (
          <StudyRoomMemberCard
            member={selectedMember}
            sky={sky}
            onClose={() => {
              play('tap');
              setSelectedMember(null);
            }}
          />
        ) : null}
      </LinearGradient>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sky: { flex: 1 },
  dust: { position: 'absolute' },
  header: {
    alignItems: 'center',
    paddingHorizontal: 20,
    zIndex: 2,
  },
  title: {
    fontFamily: 'Fraunces_500Medium',
    fontSize: 28,
    fontWeight: '500',
    letterSpacing: -0.3,
  },
  sub: {
    fontSize: 12,
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 17,
  },
  closeBtn: {
    marginTop: 14,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 9999,
  },
  closeText: { fontSize: 13, fontWeight: '700' },
  constellation: {
    position: 'relative',
    marginTop: 8,
    overflow: 'hidden',
  },
  constellationEmpty: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  starAnchor: {
    position: 'absolute',
    alignItems: 'center',
  },
  starCoreWrap: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starHalo: {
    position: 'absolute',
  },
  starCore: {
    position: 'absolute',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 10,
    elevation: 4,
  },
  selfRing: {
    position: 'absolute',
    borderWidth: 1.5,
  },
  starName: {
    marginTop: 2,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    maxWidth: 118,
  },
  starTask: {
    marginTop: 2,
    fontSize: 11,
    lineHeight: 15,
    textAlign: 'center',
    maxWidth: 118,
  },
  empty: {
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    paddingHorizontal: 32,
  },
  footer: {
    textAlign: 'center',
    fontSize: 11,
    letterSpacing: 0.3,
  },
});
