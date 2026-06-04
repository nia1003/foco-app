import { act, renderHook } from '@testing-library/react-native';
import { useTimer } from '@/hooks/useTimer';

describe('useTimer pause/resume feedback', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-06-04T00:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('pauses immediately and keeps tracking totals accurate after resume', () => {
    const { result } = renderHook(() => useTimer({ durationSeconds: 60 }));

    act(() => {
      result.current.start();
    });

    act(() => {
      jest.setSystemTime(new Date('2026-06-04T00:00:10.000Z'));
      jest.advanceTimersByTime(500);
    });

    expect(result.current.secs).toBe(50);

    act(() => {
      result.current.pause();
    });

    expect(result.current.paused).toBe(true);
    expect(result.current.secs).toBe(50);
    const pauseAt = Date.parse('2026-06-04T00:00:10.500Z');
    const resumeAt = Date.parse('2026-06-04T00:00:15.000Z');

    expect(result.current.getSnapshot()).toMatchObject({
      pauseCount: 1,
      events: [{ type: 'pause', at: pauseAt }],
    });

    act(() => {
      jest.setSystemTime(new Date('2026-06-04T00:00:15.000Z'));
      result.current.resume();
    });

    const snapshot = result.current.getSnapshot();

    expect(result.current.paused).toBe(false);
    expect(snapshot.pauseTotalSec).toBe(4.5);
    expect(snapshot.events).toEqual([
      { type: 'pause', at: pauseAt },
      { type: 'resume', at: resumeAt },
    ]);
  });
});
