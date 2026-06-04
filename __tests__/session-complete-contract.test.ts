import { readFileSync } from 'fs';
import path from 'path';

import {
  hasRequiredSessionFields,
  isMissingOptionalSessionColumnError,
  isMissingSessionTransactionRpcError,
  normalizeSessionRequest,
  withSessionResultDefaults,
} from '../supabase/functions/session-complete/sessionContract';

const projectRoot = process.cwd();

function readProjectFile(relativePath: string): string {
  return readFileSync(path.join(projectRoot, relativePath), 'utf8');
}

function extractRpcParameterNames(edgeFunctionSource: string): string[] {
  const rpcCall = edgeFunctionSource.match(
    /\.rpc\('complete_focus_session_transaction',\s*\{([\s\S]*?)\n\s*\}\)/,
  );

  if (!rpcCall) {
    throw new Error('Could not find complete_focus_session_transaction RPC call');
  }

  const names = Array.from(rpcCall[1].matchAll(/^\s*(p_[a-z0-9_]+):/gm), (match) => match[1]);
  return names.sort();
}

function extractSqlFunctionParameterNames(migrationSource: string): string[] {
  const functionSignature = migrationSource.match(
    /CREATE OR REPLACE FUNCTION public\.complete_focus_session_transaction\(\s*([\s\S]*?)\n\)/,
  );

  if (!functionSignature) {
    throw new Error('Could not find complete_focus_session_transaction migration signature');
  }

  const names = Array.from(functionSignature[1].matchAll(/^\s*(p_[a-z0-9_]+)\s+/gm), (match) => match[1]);
  return names.sort();
}

describe('session-complete contract normalization', () => {
  it('falls back safely when old clients omit Phase 2 tracking fields', () => {
    const request = normalizeSessionRequest({
      user_id: ' user-1 ',
      pet_id: 'pet-1',
      planned_duration: 1500,
      actual_duration: 900,
      completed: false,
    });

    expect(hasRequiredSessionFields(request)).toBe(true);
    expect(request).toMatchObject({
      user_id: 'user-1',
      pet_id: 'pet-1',
      task_id: null,
      planned_duration: 1500,
      actual_duration: 900,
      pause_count: 0,
      pause_total_sec: 0,
      left_app_count: 0,
      left_app_total_sec: 0,
      completed: false,
      early_stop: false,
      started_at: null,
      events: [],
      distraction_reasons: [],
      completion_percent: null,
      mood_score: null,
    });
  });

  it('normalizes Phase 2 tracking payload shape before insert and scoring', () => {
    const request = normalizeSessionRequest({
      user_id: 'user-1',
      pet_id: 'pet-1',
      task_id: ' task-1 ',
      planned_duration: 1500.2,
      actual_duration: 1499.8,
      pause_count: 2.4,
      pause_total_sec: 30.6,
      left_app_count: 1.2,
      left_app_total_sec: 20.4,
      completed: false,
      early_stop: true,
      started_at: ' 2026-06-02T00:00:00.000Z ',
      events: [
        { type: 'pause', at: 1000.4 },
        { type: 'returned', at: 2000.6 },
        { type: 'invalid', at: 3000 },
        { type: 'left_app', at: 'bad' },
      ],
      distraction_reasons: [' phone ', '', 'noise', 1],
      completion_percent: 140,
      mood_score: 4.6,
    });

    expect(request).toMatchObject({
      task_id: 'task-1',
      planned_duration: 1500,
      actual_duration: 1500,
      pause_count: 2,
      pause_total_sec: 31,
      left_app_count: 1,
      left_app_total_sec: 20,
      completed: true,
      early_stop: false,
      started_at: '2026-06-02T00:00:00.000Z',
      events: [
        { type: 'pause', at: 1000 },
        { type: 'returned', at: 2001 },
      ],
      distraction_reasons: ['phone', 'noise'],
      completion_percent: 100,
      mood_score: 5,
    });
  });

  it('keeps missing required identifiers and durations invalid', () => {
    const request = normalizeSessionRequest({
      user_id: '',
      pet_id: 'pet-1',
      planned_duration: null,
      actual_duration: 300,
    });

    expect(hasRequiredSessionFields(request)).toBe(false);
  });

  it('detects optional tracking schema-cache errors for fallback insert', () => {
    expect(
      isMissingOptionalSessionColumnError({
        code: 'PGRST204',
        message: "Could not find the 'events' column of 'sessions' in the schema cache",
      }),
    ).toBe(true);

    expect(
      isMissingOptionalSessionColumnError({
        message: 'duplicate key value violates unique constraint',
      }),
    ).toBe(false);
  });

  it('detects missing transaction RPC schema-cache errors for compatibility fallback', () => {
    expect(
      isMissingSessionTransactionRpcError({
        message:
          'Could not find the function public.complete_focus_session_transaction(p_actual_duration, p_completed, p_completion_percent, p_distraction_reasons, p_early_stop, p_ended_at, p_events, p_focus_type_result, p_left_app_count, p_left_app_total_sec, p_mood_score, p_pause_count, p_pause_total_sec, p_pet_id, p_planned_duration, p_quality_score, p_started_at, p_task_id, p_user_id, p_xp_earned) in the schema cache',
      }),
    ).toBe(true);

    expect(
      isMissingSessionTransactionRpcError({
        message: 'duplicate key value violates unique constraint',
      }),
    ).toBe(false);
  });

  it('fills missing backend quality_score before returning session-complete results', () => {
    const result = withSessionResultDefaults(
      {
        session_id: 'session-1',
        pet_id: 'pet-1',
        xp_gained: 10,
        new_xp: 110,
        new_level: 2,
        level_up: false,
        focus_type: 'steadiness',
        xp_next_level: 250,
        ended_at: '2026-05-29T00:01:00.000Z',
      },
      { quality_score: 85 },
    );

    expect(result.quality_score).toBe(85);
  });

  it('keeps the Edge Function RPC payload aligned with the DB transaction signature', () => {
    const rpcParameterNames = extractRpcParameterNames(
      readProjectFile('supabase/functions/session-complete/index.ts'),
    );
    const sqlParameterNames = extractSqlFunctionParameterNames(
      readProjectFile('supabase/migrations/20260602000002_complete_session_transaction.sql'),
    );

    expect(rpcParameterNames).toEqual(sqlParameterNames);
    expect(rpcParameterNames).toEqual([
      'p_actual_duration',
      'p_completed',
      'p_completion_percent',
      'p_distraction_reasons',
      'p_early_stop',
      'p_ended_at',
      'p_events',
      'p_focus_type_result',
      'p_left_app_count',
      'p_left_app_total_sec',
      'p_mood_score',
      'p_pause_count',
      'p_pause_total_sec',
      'p_pet_id',
      'p_planned_duration',
      'p_quality_score',
      'p_started_at',
      'p_task_id',
      'p_user_id',
      'p_xp_earned',
    ]);
  });
});
