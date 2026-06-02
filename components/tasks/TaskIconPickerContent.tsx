import React, { useEffect } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSound } from '@/components/SoundProvider';
import { useThemedStyles } from '@/hooks/useThemedStyles';
import type { AppTheme } from '@/hooks/useAppTheme';
import { TASK_SVG_ICONS } from '@/constants/taskIcons';
import { DEFAULT_TASK_ICON, type TaskIconValue } from '@/lib/taskIcon';
import { TaskIcon } from '@/components/tasks/TaskIcon';

interface Props {
  value: TaskIconValue;
  onChange: (icon: TaskIconValue) => void;
  onDone: () => void;
  accentColor?: string;
  accentBg?: string;
  accentBorder?: string;
  accentText?: string;
}

function normalizeIcon(value: TaskIconValue): TaskIconValue {
  if (value.type === 'svg') return value;
  return DEFAULT_TASK_ICON;
}

export function TaskIconPickerContent({
  value,
  onChange,
  onDone,
  accentColor,
  accentBg,
  accentBorder,
  accentText,
}: Props) {
  const { play } = useSound();
  const styles = useThemedStyles(createStyles);
  const display = normalizeIcon(value);

  useEffect(() => {
    if (value.type !== 'svg') {
      onChange(DEFAULT_TASK_ICON);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- normalize legacy emoji once
  }, []);

  const select = (icon: TaskIconValue) => {
    play('tap');
    onChange(icon);
  };

  return (
    <View>
      <Text style={styles.title}>Choose icon</Text>

      <View style={styles.preview}>
        <Text style={styles.previewLabel}>Preview</Text>
        <View style={styles.previewIcon}>
          <TaskIcon icon={display} size={32} />
        </View>
      </View>

      <ScrollView
        style={styles.gridScroll}
        contentContainerStyle={styles.grid}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {TASK_SVG_ICONS.map(({ id }) => {
          const active = display.type === 'svg' && display.value === id;
          const preview: TaskIconValue = { type: 'svg', value: id };
          return (
            <TouchableOpacity
              key={id}
              style={[
                styles.cell,
                active && styles.cellActive,
                active && accentBg ? { backgroundColor: accentBg } : null,
                active && accentBorder ? { borderColor: accentBorder } : null,
              ]}
              onPress={() => select(preview)}
              activeOpacity={0.75}
            >
              <TaskIcon icon={preview} size={22} />
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <TouchableOpacity
        style={[styles.doneBtn, accentColor ? { backgroundColor: accentColor } : null]}
        onPress={onDone}
        activeOpacity={0.85}
      >
        <Text style={[styles.doneBtnText, accentText ? { color: accentText } : null]}>
          Done
        </Text>
      </TouchableOpacity>
    </View>
  );
}

function createStyles({ colors, surfaces }: AppTheme) {
  return StyleSheet.create({
    title: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.ink,
      textAlign: 'center',
      marginBottom: 12,
    },
    preview: {
      alignItems: 'center',
      paddingVertical: 12,
      marginBottom: 12,
      borderRadius: 16,
      backgroundColor: surfaces.modalInsetBg,
    },
    previewLabel: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.inkFaint,
      letterSpacing: 1,
      marginBottom: 8,
    },
    previewIcon: {
      width: 52,
      height: 52,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: surfaces.modalSheetBg,
      borderWidth: 0.5,
      borderColor: surfaces.dividerStrong,
    },
    gridScroll: { maxHeight: 300 },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      justifyContent: 'center',
      paddingBottom: 8,
    },
    cell: {
      width: 48,
      height: 48,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: surfaces.modalInsetBg,
    },
    cellActive: {
      backgroundColor: surfaces.emojiCellActive,
      borderWidth: 1.5,
      borderColor: colors.pinkText,
    },
    doneBtn: {
      marginTop: 14,
      paddingVertical: 14,
      borderRadius: 16,
      alignItems: 'center',
      backgroundColor: surfaces.ctaBg,
    },
    doneBtnText: {
      fontSize: 15,
      fontWeight: '700',
      color: surfaces.ctaText,
    },
  });
}
