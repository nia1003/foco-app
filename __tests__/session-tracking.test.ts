import { buildSessionTrackingContract } from '@/lib/sessionTracking';
import type { TimerSnapshot } from '@/types';

const snapshot: TimerSnapshot = {
  plannedDuration: 1500,
  startedAt: Date.parse('2026-06-02T00:00:00.000Z'),
  pauseCount: 2,
  pauseTotalSec: 30.4,
  leftAppCount: 1,
  leftAppTotalSec: 20.6,
  taskId: ' task-1 ',
  events: [
    { type: 'pause', at: Date.parse('2026-06-02T00:02:00.400Z') },
    { type: 'resume', at: Date.parse('2026-06-02T00:02:30.600Z') },
    { type: 'left_app', at: Date.parse('2026-06-02T00:05:00.200Z') },
    { type: 'returned', at: Date.parse('2026-06-02T00:05:20.800Z') },
  ],
};

describe('buildSessionTrackingContract', () => {
  it('builds the Phase 2C focus tracking payload and local stats', () => {
    const contract = buildSessionTrackingContract({
      snapshot,
      userId: 'user-1',
      petId: 'pet-1',
      oldXp: 40,
      earlyStop: true,
      taskTitle: 'Deep work',
      now: Date.parse('2026-06-02T00:12:00.000Z'),
    });

    expect(contract.payload).toEqual({
      user_id: 'user-1',
      pet_id: 'pet-1',
      task_id: 'task-1',
      planned_duration: 1500,
      actual_duration: 669,
      pause_count: 2,
      pause_total_sec: 30,
      left_app_count: 1,
      left_app_total_sec: 21,
      completed: false,
      early_stop: true,
      started_at: '2026-06-02T00:00:00.000Z',
      events: [
        { type: 'pause', at: Date.parse('2026-06-02T00:02:00.400Z') },
        { type: 'resume', at: Date.parse('2026-06-02T00:02:30.600Z') },
        { type: 'left_app', at: Date.parse('2026-06-02T00:05:00.200Z') },
        { type: 'returned', at: Date.parse('2026-06-02T00:05:20.800Z') },
      ],
    });
    expect(contract.localStats).toMatchObject({
      planned_duration: 1500,
      actual_duration: 669,
      pause_total_sec: 30,
      left_app_total_sec: 21,
      completed: false,
      early_stop: true,
      old_xp: 40,
      task_title: 'Deep work',
    });
    expect(contract.defaultCompletion).toBe(45);
  });

  it('does not flag early stop when the completed threshold is met', () => {
    const contract = buildSessionTrackingContract({
      snapshot,
      userId: null,
      petId: 'pet-1',
      oldXp: 0,
      earlyStop: true,
      now: Date.parse('2026-06-02T00:26:00.000Z'),
    });

    expect(contract.payload.user_id).toBe('unknown');
    expect(contract.payload.completed).toBe(true);
    expect(contract.payload.early_stop).toBe(false);
    expect(contract.defaultCompletion).toBe(100);
  });
});
