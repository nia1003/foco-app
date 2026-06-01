import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '@/hooks/useAppTheme';
import { findTaskSvgIcon } from '@/constants/taskIcons';
import { DEFAULT_TASK_ICON, type TaskIconValue } from '@/lib/taskIcon';

interface Props {
  icon: TaskIconValue;
  size?: number;
}

export function TaskIcon({ icon, size = 20 }: Props) {
  const { colors } = useAppTheme();
  const resolved = icon.type === 'svg' ? icon : DEFAULT_TASK_ICON;
  const def = findTaskSvgIcon(resolved.value) ?? findTaskSvgIcon(DEFAULT_TASK_ICON.value);
  if (!def) return null;

  const stroke = colors.ink;
  const { Icon } = def;
  return (
    <View style={[styles.svgWrap, { width: size + 4, height: size + 4 }]}>
      <Icon size={size} color={stroke} strokeWidth={2} />
    </View>
  );
}

const styles = StyleSheet.create({
  svgWrap: { alignItems: 'center', justifyContent: 'center' },
});
