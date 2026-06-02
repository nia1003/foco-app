import { DEFAULT_TASK_ICON_ID, isValidTaskIconId } from '@/constants/taskIcons';
import type { Task, TaskIconType } from '@/types';

export interface TaskIconValue {
  type: TaskIconType;
  value: string;
}

export const DEFAULT_TASK_ICON: TaskIconValue = {
  type: 'svg',
  value: DEFAULT_TASK_ICON_ID,
};

export function resolveTaskIcon(
  task: Pick<Task, 'icon_type' | 'icon_value' | 'emoji'>,
): TaskIconValue {
  if (task.icon_type === 'svg' && task.icon_value && isValidTaskIconId(task.icon_value)) {
    return { type: 'svg', value: task.icon_value };
  }
  return DEFAULT_TASK_ICON;
}

export function focusTitleWithIcon(title: string, _icon: TaskIconValue): string {
  return title.trim();
}
