# FOCO Agent Notes

Token budget mindset: every unnecessary file read is considered a bug.
預設用繁體中文回答。

## Project Snapshot
- Expo SDK 54, Expo Router v6, React Native 0.81.
- State: Zustand stores (`authStore`, `petStore`, `usePetStore`).
- Backend: Supabase DB + Edge Functions.
- Styling: use `constants/theme.ts` tokens; headings use Fraunces.
- Active feature work usually lives under `.Codex/worktrees/`.

## Product Rules
- MVP is complete; treat new work as maintenance, polish, bug fixing, or post-MVP unless the user says otherwise.
- XP values are backend-owned. Do not show raw XP numbers except in pet level-up progress animation before -> after.
- Do not show DISC labels on single-session screens. DISC is aggregate-only on Stats.
- Single-session result UI is driven by `quality_score`.
- Keep the Liquid Glass style: `AppBackground` + `FrostCard` are the default base.

## Source Of Truth
- Focus completion / scoring / XP: `supabase/functions/session-complete/index.ts`.
- Calendar and week session data: Supabase service methods such as `getCalendarData` and `getWeekSessions`.
- Pet chat prompt lives inline in `supabase/functions/pet-chat/index.ts` as `PET_PROMPTS`.

## Workflow
- Prefer narrow searches with `rg`; avoid broad file reads.
- Before commits, inspect `git status --short` and stage only intended files.
- For reviews, answer findings-first with exact file/line references.
- If an initial fix fails, re-diagnose and update the plan before a second implementation pass.

## Verification
- Usual gates: `npm.cmd run typecheck` and focused tests when relevant.
- For scoring/XP changes, verify user-visible reward flow behavior, not only helper output.
