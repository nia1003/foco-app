import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
<<<<<<< HEAD
=======
  Keyboard,
>>>>>>> 689aea129bbfcd9f0a792a04143c36cd2047b79c
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSound } from '@/components/SoundProvider';
import { TimerGauge } from '@/components/home/TimerGauge';
import { TaskIcon } from '@/components/tasks/TaskIcon';
import { TaskIconPickerContent } from '@/components/tasks/TaskIconPickerContent';
import { Fonts } from '@/constants/fonts';
import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { useAppTheme, type AppTheme } from '@/hooks/useAppTheme';
import { useThemedStyles } from '@/hooks/useThemedStyles';
import { DEFAULT_TASK_ICON, type TaskIconValue } from '@/lib/taskIcon';
import { createTask } from '@/services/focoService';
import type { Task, TaskCategory } from '@/types';

const WHEEL_ITEM_HEIGHT = 34;
const PURPLE = '#7B61FF';
const PURPLE_SOFT = 'rgba(123,97,255,0.18)';
const PURPLE_BORDER = 'rgba(123,97,255,0.28)';
const MINUTE_OPTIONS = Array.from({ length: 12 }, (_, i) => i * 5);
const HOUR_OPTIONS = Array.from({ length: 24 }, (_, i) => i);
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

interface Props {
  visible: boolean;
  category?: TaskCategory;
  defaultDurationMin: number;
  userId: string | null;
  onClose: () => void;
  onCreated: (task: Task) => void;
}

const pad2 = (value: number) => String(value).padStart(2, '0');

type WheelOption = {
  label: string;
  value: number;
};

type AddTaskModalStyles = ReturnType<typeof createStyles>;

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function formatMonthTitle(year: number, monthIndex: number) {
  return `${year}/${pad2(monthIndex + 1)}`;
}

function buildCalendarCells(year: number, monthIndex: number) {
  const firstDay = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (Date | null)[] = [
    ...Array(firstDay.getDay()).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, monthIndex, i + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function formatDeadlineSummary(date: Date, hour: number, minute: number) {
  return `${date.getFullYear()}/${pad2(date.getMonth() + 1)}/${pad2(date.getDate())} ${pad2(hour)}:${pad2(minute)}`;
}

function buildDeadlineIso(date: Date, hour: number, minute: number) {
  const due = new Date(date);
  due.setHours(hour, minute, 0, 0);
  return due.toISOString();
}

function clampIndex(index: number, length: number) {
  return Math.max(0, Math.min(length - 1, index));
}

function WheelColumn({
  label,
  options,
  selectedIndex,
  onSelect,
  styles,
}: {
  label: string;
  options: WheelOption[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  styles: AddTaskModalStyles;
}) {
  const scrollRef = useRef<ScrollView>(null);
  const lastIndexRef = useRef(selectedIndex);
  const wheelGestureActiveRef = useRef(false);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      y: selectedIndex * WHEEL_ITEM_HEIGHT,
      animated: false,
    });
    lastIndexRef.current = selectedIndex;
  }, [options.length]);

  const resolveIndex = (y: number) =>
    Math.max(0, Math.min(options.length - 1, Math.round(y / WHEEL_ITEM_HEIGHT)));

  const handleScroll = (y: number) => {
    if (!wheelGestureActiveRef.current) return;
    const index = resolveIndex(y);
    if (index !== lastIndexRef.current) {
      lastIndexRef.current = index;
      onSelect(index);
    }
  };

  const handleScrollEnd = (y: number) => {
    if (!wheelGestureActiveRef.current) return;
    const index = resolveIndex(y);
    scrollRef.current?.scrollTo({ y: index * WHEEL_ITEM_HEIGHT, animated: true });
    lastIndexRef.current = index;
    onSelect(index);
    wheelGestureActiveRef.current = false;
  };

  const handlePress = (index: number) => {
    scrollRef.current?.scrollTo({ y: index * WHEEL_ITEM_HEIGHT, animated: true });
    lastIndexRef.current = index;
    onSelect(index);
  };

  return (
    <View style={styles.wheelColumn}>
      <Text style={styles.wheelLabel}>{label}</Text>
      <View style={styles.wheelFrame}>
        <View pointerEvents="none" style={styles.wheelHighlight} />
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          decelerationRate="normal"
          scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          contentOffset={{ x: 0, y: selectedIndex * WHEEL_ITEM_HEIGHT }}
          contentContainerStyle={styles.wheelContent}
          onTouchStart={() => {
            wheelGestureActiveRef.current = true;
          }}
          onTouchCancel={() => {
            wheelGestureActiveRef.current = false;
          }}
          onScroll={(event) => handleScroll(event.nativeEvent.contentOffset.y)}
          onMomentumScrollEnd={(event) => handleScrollEnd(event.nativeEvent.contentOffset.y)}
          onScrollEndDrag={(event) => handleScrollEnd(event.nativeEvent.contentOffset.y)}
          nestedScrollEnabled
          directionalLockEnabled
        >
          {options.map((option, index) => {
            const selected = index === selectedIndex;
            return (
              <TouchableOpacity
                key={`${label}-${option.value}`}
                style={styles.wheelItem}
                onPress={() => handlePress(index)}
                activeOpacity={0.75}
              >
                <Text style={[styles.wheelItemText, selected && styles.wheelItemTextActive]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

function CalendarPicker({
  selectedDate,
  viewYear,
  viewMonth,
  onMonthChange,
  onSelectDate,
  styles,
}: {
  selectedDate: Date;
  viewYear: number;
  viewMonth: number;
  onMonthChange: (year: number, month: number) => void;
  onSelectDate: (date: Date) => void;
  styles: AddTaskModalStyles;
}) {
  const today = startOfDay(new Date());
  const cells = buildCalendarCells(viewYear, viewMonth);

  const shiftMonth = (amount: number) => {
    const next = new Date(viewYear, viewMonth + amount, 1);
    onMonthChange(next.getFullYear(), next.getMonth());
  };

  return (
    <View style={styles.calendar}>
      <View style={styles.calendarHeader}>
        <TouchableOpacity
          style={styles.calendarNav}
          onPress={() => shiftMonth(-1)}
          activeOpacity={0.75}
        >
          <Text style={styles.calendarNavText}>{'<'}</Text>
        </TouchableOpacity>
        <Text style={styles.calendarTitle}>{formatMonthTitle(viewYear, viewMonth)}</Text>
        <TouchableOpacity
          style={styles.calendarNav}
          onPress={() => shiftMonth(1)}
          activeOpacity={0.75}
        >
          <Text style={styles.calendarNavText}>{'>'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.calendarRow}>
        {WEEKDAYS.map((day, index) => (
          <Text key={`${day}-${index}`} style={styles.weekdayText}>{day}</Text>
        ))}
      </View>

      {Array.from({ length: cells.length / 7 }, (_, weekIndex) => (
        <View key={weekIndex} style={styles.calendarRow}>
          {cells.slice(weekIndex * 7, weekIndex * 7 + 7).map((date, dayIndex) => {
            if (!date) return <View key={dayIndex} style={styles.calendarCell} />;

            const disabled = startOfDay(date).getTime() < today.getTime();
            const selected = isSameDay(date, selectedDate);
            const isToday = isSameDay(date, today);

            return (
              <TouchableOpacity
                key={date.toISOString()}
                style={styles.calendarCell}
                onPress={() => !disabled && onSelectDate(date)}
                activeOpacity={disabled ? 1 : 0.75}
              >
                <View style={[
                  styles.calendarDay,
                  isToday && styles.calendarDayToday,
                  selected && styles.calendarDaySelected,
                  disabled && styles.calendarDayDisabled,
                ]}>
                  <Text style={[
                    styles.calendarDayText,
                    selected && styles.calendarDayTextSelected,
                    disabled && styles.calendarDayTextDisabled,
                  ]}>
                    {date.getDate()}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export function AddTaskModal({
  visible,
  defaultDurationMin,
  userId,
  onClose,
  onCreated,
}: Props) {
  const { play } = useSound();
  const theme = useAppTheme();
  const { colors } = theme;
  const styles = useThemedStyles(createStyles);

  const [title, setTitle] = useState('');
  const [memo, setMemo] = useState('');
  const [icon, setIcon] = useState<TaskIconValue>(DEFAULT_TASK_ICON);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [durationMin, setDurationMin] = useState(defaultDurationMin);
  const [hasDeadline, setHasDeadline] = useState(false);
  const [deadlineAt, setDeadlineAt] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(() => startOfDay(new Date()));
  const [calendarViewYear, setCalendarViewYear] = useState(() => new Date().getFullYear());
  const [calendarViewMonth, setCalendarViewMonth] = useState(() => new Date().getMonth());
  const [selectedHourIndex, setSelectedHourIndex] = useState(23);
  const [selectedMinuteIndex, setSelectedMinuteIndex] = useState(11);
  const [timerInputEditing, setTimerInputEditing] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [saving, setSaving] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const timerInputEditingRef = useRef(false);

  const hourOptions = useMemo(
    () => HOUR_OPTIONS.map((hour) => ({ label: pad2(hour), value: hour })),
    [],
  );
  const minuteOptions = useMemo(
    () => MINUTE_OPTIONS.map((minute) => ({ label: pad2(minute), value: minute })),
    [],
  );

  const defaultDeadline = useMemo(() => {
    const date = new Date();
    return {
      date: startOfDay(date),
      viewYear: date.getFullYear(),
      viewMonth: date.getMonth(),
      hourIndex: 23,
      minuteIndex: 11,
    };
  }, [visible]);

  const currentHourIndex = clampIndex(selectedHourIndex, hourOptions.length);
  const currentMinuteIndex = clampIndex(selectedMinuteIndex, minuteOptions.length);

  const syncDeadline = useCallback((
    date: Date,
    hourIndex: number,
    minuteIndex: number,
  ) => {
    const hour = hourOptions[clampIndex(hourIndex, hourOptions.length)]?.value ?? 0;
    const minute = minuteOptions[clampIndex(minuteIndex, minuteOptions.length)]?.value ?? 0;
    setDeadlineAt(buildDeadlineIso(date, hour, minute));
  }, [hourOptions, minuteOptions]);

  const resetForm = useCallback(() => {
    setTitle('');
    setMemo('');
    setIcon(DEFAULT_TASK_ICON);
    setIconPickerOpen(false);
    setDurationMin(defaultDurationMin);
    setHasDeadline(false);
    setDeadlineAt(null);
    setSelectedDate(defaultDeadline.date);
    setCalendarViewYear(defaultDeadline.viewYear);
    setCalendarViewMonth(defaultDeadline.viewMonth);
    setSelectedHourIndex(defaultDeadline.hourIndex);
    setSelectedMinuteIndex(defaultDeadline.minuteIndex);
    setTimerInputEditing(false);
    setKeyboardHeight(0);
    setSaving(false);
  }, [defaultDeadline.date, defaultDeadline.hourIndex, defaultDeadline.minuteIndex, defaultDeadline.viewMonth, defaultDeadline.viewYear, defaultDurationMin]);

  const handleToggleDeadline = (value: boolean) => {
    setHasDeadline(value);
    if (value) {
      syncDeadline(selectedDate, currentHourIndex, currentMinuteIndex);
    } else {
      setDeadlineAt(null);
    }
  };

  const handleDateSelect = (date: Date) => {
    const nextDate = startOfDay(date);
    setSelectedDate(nextDate);
    syncDeadline(nextDate, currentHourIndex, currentMinuteIndex);
  };

  const handleCalendarMonthChange = (year: number, month: number) => {
    setCalendarViewYear(year);
    setCalendarViewMonth(month);
  };

  const handleHourSelect = (index: number) => {
    const nextHourIndex = clampIndex(index, hourOptions.length);
    setSelectedHourIndex(nextHourIndex);
    syncDeadline(selectedDate, nextHourIndex, currentMinuteIndex);
  };

  const handleMinuteSelect = (index: number) => {
    const nextMinuteIndex = clampIndex(index, minuteOptions.length);
    setSelectedMinuteIndex(nextMinuteIndex);
    syncDeadline(selectedDate, currentHourIndex, nextMinuteIndex);
  };

  const deadlineLabel = formatDeadlineSummary(
    selectedDate,
    hourOptions[currentHourIndex]?.value ?? 0,
    minuteOptions[currentMinuteIndex]?.value ?? 0,
  );

  useEffect(() => {
    if (visible) resetForm();
  }, [visible, resetForm]);

  const scrollTimerIntoView = useCallback(() => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 80);
  }, []);

  const handleTimerInputFocus = useCallback(() => {
    timerInputEditingRef.current = true;
    setTimerInputEditing(true);
    scrollTimerIntoView();
  }, [scrollTimerIntoView]);

  const handleTimerInputBlur = useCallback(() => {
    timerInputEditingRef.current = false;
    setTimerInputEditing(false);
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates?.height ?? 260);
      if (timerInputEditingRef.current) scrollTimerIntoView();
    });
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardHeight(0));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [scrollTimerIntoView]);

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleCreate = async () => {
    const trimmed = title.trim();
    const trimmedMemo = memo.trim();
    if (!trimmed) {
      Alert.alert('Title required', 'Enter a task name to continue.');
      return;
    }
    if (hasDeadline && !deadlineAt) {
      Alert.alert('Deadline required', 'Choose a deadline date and time.');
      return;
    }

    const category = hasDeadline ? 'task' : 'daily';
    const deadlineValue = hasDeadline ? deadlineAt : null;
    setSaving(true);
    try {
      if (!userId) {
        const local: Task = {
          id: `local-${Date.now()}`,
          user_id: 'mock-user',
          title: trimmed,
          duration_min: durationMin,
          status: 'pending',
          category,
          created_at: new Date().toISOString(),
          icon_type: icon.type,
          icon_value: icon.value,
          deadline_at: deadlineValue,
          ...(trimmedMemo ? { memo: trimmedMemo } : {}),
        };
        play('tap');
        onCreated(local);
        handleClose();
        return;
      }

      const created = await createTask(userId, trimmed, durationMin, {
        category,
        icon_type: icon.type,
        icon_value: icon.value,
        deadline_at: deadlineValue,
        ...(trimmedMemo ? { memo: trimmedMemo } : {}),
      });
      play('tap');
      onCreated(created);
      handleClose();
    } catch {
      Alert.alert('Could not create task', 'Please check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={handleClose}>
<<<<<<< HEAD
      <Pressable style={styles.backdrop} onPress={handleClose}>
        <KeyboardAvoidingView
          style={styles.keyboardAvoider}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={0}
        >
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            nestedScrollEnabled
          >
=======
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable style={styles.backdrop} onPress={handleClose}>
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <ScrollView
              ref={scrollRef}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled
            >
>>>>>>> 689aea129bbfcd9f0a792a04143c36cd2047b79c
            {iconPickerOpen ? (
              <>
                <TouchableOpacity
                  style={styles.backRow}
                  onPress={() => {
                    play('tap');
                    setIconPickerOpen(false);
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={styles.backText}>{'< Back'}</Text>
                </TouchableOpacity>
                <TaskIconPickerContent
                  value={icon}
                  onChange={setIcon}
                  accentColor={PURPLE}
                  accentBg={PURPLE_SOFT}
                  accentBorder={PURPLE_BORDER}
                  accentText={colors.white}
                  onDone={() => {
                    play('tap');
                    setIconPickerOpen(false);
                  }}
                />
              </>
            ) : (
              <>
            <View style={styles.headerRow}>
              <View style={styles.headerCopy}>
                <Text style={styles.title}>+ Task</Text>
                <Text style={styles.subtitle}>
                  {hasDeadline ? 'Deadline task' : 'Daily / no deadline'}
                </Text>
              </View>
              <View style={styles.deadlineSwitchWrap}>
                <Text style={styles.switchLabel}>Deadline</Text>
                <Switch
                  value={hasDeadline}
                  onValueChange={handleToggleDeadline}
                  trackColor={{ false: colors.border, true: PURPLE_SOFT }}
                  thumbColor={hasDeadline ? PURPLE : colors.white}
                />
              </View>
            </View>

            <TouchableOpacity
              style={styles.iconRow}
              onPress={() => {
                play('tap');
                setIconPickerOpen(true);
              }}
              activeOpacity={0.8}
            >
              <View style={styles.iconPreview}>
                <TaskIcon icon={icon} size={26} />
              </View>
              <View style={styles.iconCopy}>
                <Text style={styles.iconLabel}>Task icon</Text>
                <Text style={styles.iconHint}>Tap to choose an icon</Text>
              </View>
            </TouchableOpacity>

            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="Enter task name"
              placeholderTextColor={colors.inkFaint}
              autoFocus
              returnKeyType="next"
            />

            <TextInput
              style={[styles.input, styles.memoInput]}
              value={memo}
              onChangeText={setMemo}
              placeholder="Memo (optional)"
              placeholderTextColor={colors.inkFaint}
              multiline
              textAlignVertical="top"
            />

            {hasDeadline && (
              <>
                <Text style={styles.timerLabel}>deadline</Text>
                <View style={styles.pickerPanel}>
                  <View style={styles.pickerGroup}>
                    <Text style={styles.pickerGroupLabel}>Date</Text>
                    <CalendarPicker
                      selectedDate={selectedDate}
                      viewYear={calendarViewYear}
                      viewMonth={calendarViewMonth}
                      onMonthChange={handleCalendarMonthChange}
                      onSelectDate={handleDateSelect}
                      styles={styles}
                    />
                  </View>
                  <View style={styles.pickerGroup}>
                    <Text style={styles.pickerGroupLabel}>Time</Text>
                    <View style={styles.wheelRow}>
                      <WheelColumn
                        label="Hour"
                        options={hourOptions}
                        selectedIndex={currentHourIndex}
                        onSelect={handleHourSelect}
                        styles={styles}
                      />
                      <WheelColumn
                        label="Minute"
                        options={minuteOptions}
                        selectedIndex={currentMinuteIndex}
                        onSelect={handleMinuteSelect}
                        styles={styles}
                      />
                    </View>
                  </View>
                </View>
                {deadlineLabel && (
                  <Text style={styles.deadlineSelected}>Due: {deadlineLabel}</Text>
                )}
              </>
            )}

            <Text style={styles.timerLabel}>focus duration</Text>
            <TimerGauge
              value={durationMin}
              onChange={setDurationMin}
              onInputFocus={handleTimerInputFocus}
              onInputBlur={handleTimerInputBlur}
            />
            {timerInputEditing && (
              <View style={{ height: Math.max(36, keyboardHeight * 0.08) }} />
            )}

            <View style={styles.actions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={handleClose} activeOpacity={0.8}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.createBtn, saving && styles.createBtnDisabled]}
                onPress={handleCreate}
                disabled={saving}
                activeOpacity={0.85}
              >
                <Text style={styles.createText}>{saving ? 'Saving...' : 'Create'}</Text>
              </TouchableOpacity>
            </View>
              </>
            )}
            </ScrollView>
          </Pressable>
        </Pressable>
<<<<<<< HEAD
        </KeyboardAvoidingView>
      </Pressable>
=======
      </KeyboardAvoidingView>
>>>>>>> 689aea129bbfcd9f0a792a04143c36cd2047b79c
    </Modal>
  );
}

function createStyles({ colors, surfaces, isDark }: AppTheme) {
  return StyleSheet.create({
  keyboardView: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: surfaces.modalBackdrop,
    justifyContent: 'flex-end',
  },
  keyboardAvoider: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: surfaces.modalSheetBg,
    borderTopLeftRadius: Radius['3xl'],
    borderTopRightRadius: Radius['3xl'],
    paddingHorizontal: Spacing['2xl'],
    paddingTop: Spacing.xxl,
    paddingBottom: Spacing['4xl'],
    maxHeight: '90%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.xl,
    marginBottom: Spacing['2xl'],
  },
  headerCopy: { flex: 1 },
  title: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.xxl,
    fontWeight: FontWeight.medium,
    color: colors.ink,
    letterSpacing: 0,
    marginBottom: 2,
  },
  subtitle: {
    fontSize: FontSize.xs,
    color: colors.inkSoft,
  },
  deadlineSwitchWrap: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  switchLabel: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    color: colors.inkFaint,
    letterSpacing: 0.2,
  },
  backRow: {
    alignSelf: 'flex-start',
    marginBottom: Spacing.md,
  },
  backText: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    color: PURPLE,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.lg,
    backgroundColor: PURPLE_SOFT,
    borderWidth: 1,
    borderColor: PURPLE_BORDER,
    marginBottom: Spacing.xl,
  },
  iconPreview: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: surfaces.modalSheetBg,
  },
  iconCopy: {
    flex: 1,
  },
  iconLabel: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    color: colors.ink,
  },
  iconHint: {
    fontSize: FontSize.xs,
    color: colors.inkFaint,
    marginTop: 2,
  },
  input: {
    fontSize: FontSize.base,
    color: colors.ink,
    minHeight: 52,
    paddingVertical: 0,
    paddingHorizontal: Spacing.xl,
    borderWidth: 1,
    borderColor: surfaces.dividerStrong,
    borderRadius: Radius.lg,
    backgroundColor: surfaces.inputBg === 'transparent' ? surfaces.modalInsetBg : surfaces.inputBg,
    marginBottom: Spacing.xl,
    textAlignVertical: 'center',
  },
  memoInput: {
    fontSize: FontSize.sm,
    minHeight: 92,
    lineHeight: 20,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.lg,
    marginBottom: Spacing['2xl'],
    textAlignVertical: 'top',
  },
  timerLabel: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    color: colors.inkFaint,
    letterSpacing: 0.2,
    marginBottom: Spacing.lg,
    textTransform: 'uppercase',
  },
  pickerPanel: {
    backgroundColor: surfaces.panelBg,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: surfaces.panelBorder,
  },
  pickerGroup: {
    marginBottom: Spacing.xl,
  },
  pickerGroupLabel: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    color: colors.inkSoft,
    marginBottom: Spacing.md,
    letterSpacing: 0.2,
  },
  calendar: {
    borderRadius: Radius.lg,
    backgroundColor: surfaces.modalSheetBg,
    borderWidth: 1,
    borderColor: surfaces.dividerStrong,
    padding: Spacing.md,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  calendarNav: {
    width: 30,
    height: 30,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: surfaces.barBtnBg,
  },
  calendarNavText: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
    color: PURPLE,
  },
  calendarTitle: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    color: colors.ink,
  },
  calendarRow: {
    flexDirection: 'row',
  },
  weekdayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    color: colors.inkFaint,
    paddingVertical: 5,
  },
  calendarCell: {
    flex: 1,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarDay: {
    width: 30,
    height: 30,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarDayToday: {
    borderWidth: 1,
    borderColor: PURPLE,
  },
  calendarDaySelected: {
    backgroundColor: PURPLE,
  },
  calendarDayDisabled: {
    opacity: 0.3,
  },
  calendarDayText: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    color: colors.ink,
  },
  calendarDayTextSelected: {
    color: colors.white,
  },
  calendarDayTextDisabled: {
    color: colors.inkFaint,
  },
  wheelRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  wheelColumn: {
    flex: 1,
  },
  wheelLabel: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    color: colors.inkFaint,
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
  wheelFrame: {
    height: WHEEL_ITEM_HEIGHT * 3,
    borderRadius: Radius.lg,
    backgroundColor: surfaces.modalSheetBg,
    borderWidth: 1,
    borderColor: surfaces.dividerStrong,
    overflow: 'hidden',
  },
  wheelHighlight: {
    position: 'absolute',
    left: 6,
    right: 6,
    top: WHEEL_ITEM_HEIGHT,
    height: WHEEL_ITEM_HEIGHT,
    borderRadius: Radius.md,
    backgroundColor: PURPLE_SOFT,
    borderWidth: 1,
    borderColor: PURPLE_BORDER,
    zIndex: 1,
  },
  wheelContent: {
    paddingVertical: WHEEL_ITEM_HEIGHT,
  },
  wheelItem: {
    height: WHEEL_ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  wheelItemText: {
    textAlign: 'center',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
    color: colors.inkFaint,
  },
  wheelItemTextActive: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    color: colors.ink,
  },
  deadlineSelected: {
    fontSize: FontSize.xs,
    color: colors.inkSoft,
    marginBottom: Spacing.xl,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.lg,
    marginTop: Spacing.xxl,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: Spacing.lg,
    borderRadius: Radius.lg,
    backgroundColor: surfaces.pillBg,
    borderWidth: 1,
    borderColor: surfaces.pillBorder,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    color: colors.inkSoft,
  },
  createBtn: {
    flex: 2,
    paddingVertical: Spacing.lg,
    borderRadius: Radius.lg,
    backgroundColor: PURPLE,
    alignItems: 'center',
  },
  createBtnDisabled: { opacity: 0.5 },
  createText: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    color: isDark ? colors.background : colors.white,
  },
  });
}
