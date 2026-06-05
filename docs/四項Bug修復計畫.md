# 四項 Bug 修復計畫

分支：`fix/bugfix-20260601`

日期：2026-06-01

## 目標

以最小範圍修正目前待處理的四個 bug，並讓每個修正都有可重現的問題描述、明確的驗收條件與對應測試。

本計畫採用 `karpathy-guidelines` 的原則：

- 先釐清假設，不把不確定的 bug 原因寫死。
- 每個 bug 先建立可重現路徑，再改程式。
- 修改只碰必要檔案，不順手重構無關程式碼。
- 每個 Phase 都要有可執行的驗證方式。

## Bug 清單

以下為本輪要修的四個 bug。Phase 0 已先把每個 bug 轉成可重現、可驗收的工作項目；實際裝置截圖與完整 console / Supabase log 仍需在各修復 Phase 跑 manual smoke 時補齊。

| Bug | 使用者可見症狀 | 預期行為 | 實際行為 | 重現步驟 | 平台 / 環境 | 相關截圖或 log |
| --- | --- | --- | --- | --- | --- | --- |
| Bug 1 - Auth / Profile 流程錯誤 | 登入、註冊、設定 profile 時會跳出 bug | 使用者可完成登入 / 註冊 / profile 設定；無效帳密或缺少必填欄位時顯示可理解錯誤，且不造成卡死或錯誤 route | 流程中跳出錯誤；實際錯誤文字與觸發點需在 Phase 1 以 console / Supabase response 補齊 | 1. 冷啟 app，使用既有帳號登入。2. 登出後建立新帳號。3. 完成 profile setup。4. 關閉並重開 app，驗證既有 session restore。5. 分別輸入錯誤密碼與缺少必填欄位確認錯誤狀態 | iOS / Android / Expo Go 皆需跑；Phase 0 尚未取得真機截圖 | Phase 0 未取得 runtime log；Phase 1 需保存 sanitized auth / profile error |
| Bug 2 - 專注追蹤數據不足 | 目前 session 只追蹤 `pause`、`left app` | 能追蹤更完整且可分析的專注事件或統計資料，且新增資料可被 session-complete、Stats、dashboard read-model 或後續 Phase 3 分類讀取 | 可用資料過少，後續洞察與分類不夠可靠 | 1. 建立任務並開始 Focus。2. 暫停 / 繼續至少 2 次。3. 將 app background 再 foreground。4. 完成本次 session 並送出 Reflection。5. 檢查送往 `session-complete` 的 payload 與 session row 是否只有 pause / left app 類資料 | iOS / Android 需分別確認 background / foreground tracking；Phase 0 僅完成 source-of-truth 初查 | 已知 source of truth：`app/(app)/focus.tsx` -> `types/SessionPayload` -> `supabase/functions/session-complete/index.ts`；Phase 2 補 payload / DB evidence |
| Bug 3 - 輸入時鍵盤遮住頁面區塊 | 使用者輸入時，鍵盤會擋住表單或按鈕 | 鍵盤彈出時頁面應往上推，仍能看到正在輸入的欄位與主要操作 | 畫面區塊被鍵盤遮住 | 1. 在 login email / password 欄位叫出鍵盤。2. 在 signup email / password 欄位叫出鍵盤。3. 在 profile setup 表單叫出鍵盤。4. 在 Home 任務輸入欄叫出鍵盤。5. 在 Reflection 文字輸入欄叫出鍵盤。6. 驗證主要 CTA 未被鍵盤遮住且可點擊 | 已補 keyboard avoiding / scroll 行為；iOS / Android manual smoke 尚未執行 | Phase 4 已完成實作；需補 before / after 截圖或 manual smoke 結果 |
| Bug 4 - 分類邏輯不穩或不夠準 | session 分類結果需要優化 | 長期專注人格改由最近 5 到 8 次 session 與長期 baseline 的 aggregate signals 推導；單次 session 結果仍以 `quality_score` 驅動 | 目前分類可能過度依賴單次資料與單次 `focus_type_result` | 1. 準備同一使用者最近多筆 session。2. 建立一筆異常高或異常低品質 session。3. 進入 Analysis / Stats。4. 檢查分類是否因單次異常完全翻轉。5. 確認單次 session 畫面不顯示 DISC label | Stats / Analysis 相關流程；Phase 0 僅完成 source-of-truth 初查 | 已知相關入口：`app/(app)/analysis.tsx`、`app/(app)/stats.tsx`、`services/focoService.ts` 的 session 讀取；Phase 3 補公式 evidence |

## 成功標準

- 四個 bug 都有明確的 root cause 或至少有可驗證的修復理由。
- 每個 bug 都有下列其中一種驗證：
  - 自動化 regression test。
  - 明確的 manual smoke test。
  - 若無法自動化，文件需記錄無法自動化的原因。
- `npm.cmd run typecheck` 通過。
- `npm.cmd test -- --runInBand` 通過，或明確記錄失敗測試與原因。
- 若 bug 涉及 Supabase Edge Function，需額外驗證 request / response contract。
- 若 bug 涉及資料保存，需確認 DB / local store 是否已有必要欄位；沒有時先記錄 migration 需求，不直接猜 schema。
- 不顯示 raw XP 數字，除非是在寵物 level-up progress bar 的 before -> after 動畫中。
- 單次 session 畫面不新增 DISC type label；DISC 仍只屬於 Stats aggregate。

## 非目標

- 不重做 UI 視覺系統。
- 不新增與四個 bug 無關的功能。
- 不做大範圍架構重構。
- 不修改資料庫 schema，除非 bug root cause 已確認必須修改 migration，例如追蹤事件沒有可保存位置。

## Phase 0 - Triage 與基準確認

目的：

- 把四個 bug 轉成可重現、可驗證的工作項目。
- 建立修復前的測試基準，避免修一個 bug 時引入新 regression。

工作項目：

- 補齊上方四個 bug 的錯誤訊息、重現環境與 log。
- 依風險排序：
  - P0：阻塞登入、專注流程、反思送出、Reward 結算、資料寫入。
  - P1：資料顯示錯誤、狀態同步錯誤、重要 UI 行為錯誤。
  - P2：局部視覺、文案、非阻塞體驗問題。
- 本輪初步排序：
  - P0：Bug 1 - Auth / Profile 流程錯誤。
  - P1：Bug 2 - 專注追蹤數據不足。
  - P1：Bug 4 - 分類邏輯不穩或不夠準。
  - P2：Bug 3 - 輸入時鍵盤遮住頁面區塊。
- 先跑基準檢查：
  - `npm.cmd run typecheck`
  - `npm.cmd test -- --runInBand`
- 記錄目前失敗項目，不把既有失敗誤判成新修正造成的問題。

驗收項目：

- 四個 bug 都有重現步驟。
- 每個 bug 都有預期行為與驗收條件。
- 已知測試基準寫回本文件或後續開發日誌。

Phase 0 基準結果（2026-06-01）：

- `npm.cmd run typecheck`：失敗，既有 TypeScript / dependency baseline 卡在 `components/pets/PetRenderer.tsx`，包含 `@react-three/fiber`、`@react-three/drei` 型別或套件找不到，以及 JSX intrinsic elements `group`、`primitive`、`ambientLight`、`directionalLight` 不存在。
- `npm.cmd test -- --runInBand`：失敗，5 個 test suites 通過、1 個 suite 失敗。失敗 suite 為 `__tests__/reflection-submit.test.tsx`，原因是 Jest 環境載入 `services/audioService.ts` 時找不到 native module `ExponentAV`。
- 本次 Phase 0 未修改 app code；上述失敗先記為修復前 baseline，不視為後續 bug fix regression。
- Phase 1 到 Phase 4 若新增或修改測試，需避免把上述既有 baseline 誤判成本次變更造成。

## Phase 1 - Auth / Profile 流程錯誤

目的：

- 修正登入、註冊、設定 profile 時跳出的錯誤，先恢復進入 app 的基本路徑。

假設：

- 問題可能在 Supabase auth session restore、註冊後 profile 建立、profile 必填欄位、或 route guard 導航順序。
- 實際 root cause 需以重現時的錯誤訊息與 log 判斷，不先預設是前端或後端問題。

可能目標檔案：

- `app/(auth)/*`
- `app/(app)/*`
- `stores/authStore.ts`
- `services/focoService.ts`
- `lib/supabase.ts`
- Supabase profile 相關 migration / function，如實際 root cause 指向後端。

流程：

1. 分別重現登入、註冊、新使用者 profile setup、既有使用者 session restore。
2. 記錄實際錯誤文字、console log、Supabase auth / database response。
3. 能自動化時，先新增或更新一個會失敗的 regression test。
4. 確認 auth state、profile state、route guard 三者的 source of truth。
5. 以最小修改修正 root cause。
6. 跑與 auth / profile 相關的 targeted test。

驗收項目：

- 新使用者可以註冊並完成 profile 設定。
- 既有使用者可以登入並進到正確 app route。
- 無效帳密或缺少必填欄位時，顯示可理解的錯誤，不造成卡死或錯誤 route。
- App 重開後有效 session 可以 restore；失效 session 會乾淨回到登入流程。
- 若無法寫自動化測試，manual smoke test 步驟已記錄。

Phase 1 結果（2026-06-01）：

- Root cause：OTP 註冊流程會先建立 Supabase auth user，DB trigger 因此用預設值建立 `public.users.name = 'User'`；profile setup 後只更新 auth metadata，沒有同步 `public.users`，造成 profile source of truth 分裂。
- 修正：新增 `authService.completeProfile()`，在 OTP profile setup 時同時更新 Supabase Auth metadata 與 `public.users`；`stores/authStore.updateProfile()` 的設定頁改名也同步 upsert `public.users`。
- Regression test：新增 `__tests__/auth-profile.test.ts`，覆蓋 onboarding profile setup 與設定頁改名的 Auth metadata / `public.users` 同步。
- 驗證：`npm.cmd test -- auth-profile.test.ts --runInBand` 通過，2 tests passed。
- 整體 gate：`npm.cmd run typecheck` 仍因 Phase 0 baseline 的 `components/pets/PetRenderer.tsx` Three 型別問題失敗；`npm.cmd test -- --runInBand` 目前 6 suites passed、1 suite failed，失敗仍為 Phase 0 baseline 的 `ExponentAV` native module mock 缺失。

## Phase 2 - 專注追蹤數據擴充

目的：

- 建立可信、可回溯、可被 dashboard / Stats / 後續分析使用的 session tracking data pipeline。
- 本階段不是 bug fix，也不直接調整 `quality_score`、XP 或使用者可見分類；分數公式調整留到 Phase 3。

拆分原則：

- Phase 2A - 指標定義與資料契約。
- Phase 2B - 儲存設計與 migration。
- Phase 2C - 前端 instrumentation。
- Phase 2D - 後端 ingestion 與 payload contract test。
- Phase 2E - Dashboard / read-model readiness。

### Phase 2A - 指標定義與資料契約

目的：

- 先定義 tracking terminology、raw signals、derived metrics 與 payload contract，避免在實作時把資料收集、分數公式、dashboard 呈現混在一起。

目前已存在的資料線索：

- `pause_count`、`pause_total_sec`：使用者在 focus session 中手動暫停的次數與累計秒數。
- `left_app_count`、`left_app_total_sec`：focus session timer running 時 app 從 active 切到 inactive / background 並返回的次數與累計秒數。
- `events`：session timeline，目前事件型別為 `pause`、`resume`、`left_app`、`returned`。
- `early_stop`：使用者提前結束且未達完成門檻。
- `planned_duration`、`actual_duration`：設定專注秒數與扣除 pause / left app 後的實際專注秒數。
- `completion_percent`、`mood_score`、`distraction_reasons`：reflection 階段由使用者回報的完成度、心情與分心原因。
- 最適專注長度推薦：目前應視為 derived insight，不是單次 session payload 的 raw field；需要由多次 session 的 tracking data 聚合推導。

資料分類：

| 類型 | 欄位 / 事件 | 來源 | 用途 |
| --- | --- | --- | --- |
| Raw event | `pause`、`resume`、`left_app`、`returned` | Focus timer / AppState | 還原 session timeline、debug tracking、未來分析事件序列 |
| Session summary | `pause_count`、`pause_total_sec`、`left_app_count`、`left_app_total_sec` | Timer snapshot | Stats aggregate、dashboard 指標、後續分析 input |
| Duration signal | `planned_duration`、`actual_duration`、duration gap / ratio | Timer snapshot | 完成度推估、趨勢分析、後續分析 input |
| Completion signal | `completed`、`early_stop`、`completion_percent` | Timer + Reflection | 區分自然完成、提前結束、主觀完成度 |
| Reflection signal | `mood_score`、`completion_percent`、`distraction_reasons` | 微反思表單 | 使用者自評、分心原因標籤統計、dashboard insight、後續分析輔助 |
| Derived insight | 最適專注長度推薦 | 多次 session aggregate | Dashboard / Stats 建議與長期趨勢，不直接寫入單次 session payload |

推薦納入的追蹤 / 洞察項目：

- 暫停總時間：保留 `pause_total_sec`，並與 `pause_count` 一起作為中斷強度指標。
- 結束後專注自評：由微反思表單的 `completion_percent` 表示；後續可與實際完成比例交叉比對。
- 分心原因標籤統計：由微反思表單的 `distraction_reasons` 聚合；單次只存 tags，統計由 dashboard / Stats read-model 計算。
- App 離開總時長：保留 `left_app_total_sec`，並與 `left_app_count` 一起作為外部中斷指標。
- 最適專注長度推薦：不作為 raw tracking 欄位；由多次 session 的 `planned_duration`、`actual_duration`、`completion_percent`、`pause_total_sec`、`left_app_total_sec` 推導。

衍生指標設計方向：

| 洞察 | 建議輸入 | 初步規則方向 | 階段 |
| --- | --- | --- | --- |
| 中斷強度 | `pause_count`、`pause_total_sec`、`left_app_count`、`left_app_total_sec` | 分開保存手動暫停與離開 app，不先合併成單一 distraction score | Phase 2E / Phase 3 |
| 自評落差 | `actual_duration` / `planned_duration`、`completion_percent` | 比較客觀完成比例與使用者自評，找出高時長但低自評或低時長但高自評案例 | Phase 2E / Phase 3 |
| 分心原因排行 | `distraction_reasons` | 最近 N 次 session 聚合 tag frequency，避免單次標籤誤導 | Phase 2E |
| 最適專注長度 | `planned_duration`、`actual_duration`、`completion_percent`、pause / left app totals | 從最近多次 session 找完成度高、中斷低的 duration bucket | Phase 3 或後續 dashboard phase |

事件語意：

- `pause`：使用者在 focus session timer running 時主動按下 Pause。
- `resume`：使用者從手動暫停狀態回到 focus timer running。
- `left_app`：focus session timer running 且未手動暫停時，AppState 從 active 進入 inactive / background。
- `returned`：前一次 `left_app` 後，AppState 回到 active。
- `early_stop`：使用者提前結束且 `actual_duration` 未達完成門檻；它是 session-level flag，不是 timeline event。
- `completed`：本次 session 是否達完成門檻；目前可被 `completion_percent >= 90` 覆蓋。
- `abandoned`：目前不新增正式欄位。若未來需要追蹤「離開 focus flow 且未送出 reflection」，應另設 draft / abandoned session 流程，不塞進 `session-complete`。

資料契約決策：

- Phase 2A 不新增欄位、不改分數、不改 UI。
- `quality_score` 與 XP 仍由 `session-complete` 管理，Phase 2 只保證 tracking data 可被後續分析或公式讀取。
- `events` 保留 raw timeline；summary columns 保留給查詢與 aggregate，避免 dashboard 每次都解析 timeline。
- Reflection signals 先維持存在 `sessions` row；除非未來有多次 reflection 或長文分析需求，否則暫不拆獨立 reflection table。
- 微反思表單內的自評與分心原因是 Phase 2 的正式資料來源之一，但 Phase 2A 只定義契約，不重做表單 UI。
- 最適專注長度推薦屬於 derived insight；Phase 2 只建立資料 pipeline，推薦公式與呈現留到 Phase 3 或後續 dashboard phase。
- 鍵盤輸入、profile 行為、登入 / 註冊行為不算 focus distraction；只有 focus session 期間的 timer / AppState / reflection data 進入本契約。
- 舊 client 缺少新欄位時，後端應 fallback 到安全預設值，不讓 session-complete 失敗。

Phase 2A 驗收項目：

- Phase 2 已拆成 2A 到 2E，後續實作邊界清楚。
- 已定義目前 tracking 欄位與事件語意。
- 已納入暫停總時間、微反思自評、分心原因標籤統計、App 離開總時長、最適專注長度推薦的資料 pipeline 設計位置。
- 已確認 Phase 2A 不修改 `quality_score`、XP 或 UI。
- 已明確標記 `abandoned` 暫不納入本輪資料契約。

### Phase 2B - 儲存設計與 migration

目的：

- 根據 Phase 2A 契約確認既有 sessions 欄位是否足夠，若不足才新增 migration。

待確認：

- 是否需要新增 `duration_gap_sec`、`focus_ratio` 這類 derived summary 欄位，或維持查詢時計算。
- 是否需要新增 dashboard read-model / view 來保存最適專注長度、分心原因統計等 aggregate 結果；初步建議先查詢時計算，不急著寫回 sessions。
- 是否需要為 `events` 加 schema validation，避免任意 json 進入 sessions。
- 是否需要獨立 `session_events` table；初步判斷 dashboard aggregate 不需要，事件級查詢或大量 timeline 分析才需要。

Phase 2B 結果（2026-06-02）：

- 盤點結果：既有 `sessions` 已具備 Phase 2A 所需 raw / summary 欄位，包括 `planned_duration`、`actual_duration`、`pause_count`、`pause_total_sec`、`left_app_count`、`left_app_total_sec`、`completed`、`early_stop`、`quality_score`、`events`、`distraction_reasons`、`completion_percent`、`mood_score`。
- 決策：不新增 `duration_gap_sec`、`focus_ratio` 欄位；這兩者由查詢或 helper 從 `planned_duration` / `actual_duration` 計算，避免把 derived data 寫回 session row。
- 決策：暫不新增 dashboard read-model / view，也不拆 `session_events` table；Phase 2E 先從 `sessions` 聚合，只有未來需要大量事件級查詢或 timeline 分析時才拆表。
- Migration：新增 `supabase/migrations/20260602000001_session_tracking_storage.sql`，補齊 tracking summary 欄位與 `events` 的 default / non-null hardening。
- Migration：新增 `sessions_tracking_metrics_check`，限制 duration、pause、left app、`quality_score`、`completion_percent`、`mood_score` 的合法範圍。
- Migration：新增 `public.is_valid_session_events(jsonb)` 與 `sessions_events_shape_check`，限制 `events` 必須是 array，且每個 event 只能是 `pause`、`resume`、`left_app`、`returned` 並帶 numeric `at`。
- 相容性：`events` 與 metrics check 使用 `NOT VALID`，新寫入會被約束，既有 rows 不會因舊資料未清理而阻擋 migration。

### Phase 2C - 前端 instrumentation

目的：

- 補齊 Focus / Reflection 期間真正需要送出的 tracking payload。

待確認的追蹤項目：

- pause 次數與總暫停時間。
- app background / foreground 次數與離開總時長。
- timer 是否提前結束。
- 實際專注時長與設定時長差距。
- reflection completion、mood、distraction reasons。
- 微反思表單送出的自評與分心原因需明確併入 session tracking contract。
- 鍵盤輸入或 profile 行為不應被當作專注中 distraction，除非事件發生在 focus session 內。

Phase 2C 結果（2026-06-02）：

- 新增 `lib/sessionTracking.ts`，集中產生 Focus -> Reflection 的 Phase 2 tracking payload 與 local stats，避免 `focus.tsx` 分散手寫 `pause`、`left_app`、duration、events 欄位。
- Focus payload 目前會送出 `planned_duration`、`actual_duration`、`pause_count`、`pause_total_sec`、`left_app_count`、`left_app_total_sec`、`completed`、`early_stop`、`started_at`、`events`，並正規化 task id、秒數與 event timestamp。
- Focus local stats 也保留 `planned_duration`、`pause_total_sec`、`left_app_total_sec`、`completed`、`early_stop`，讓後續 Reward / Analysis 前端結果鏈不只拿到局部欄位。
- Reflection submit 會把 `distraction_reasons`、`completion_percent`、`mood_score` 合併進 `completeSession` payload；reward route result 也保留這些 reflection tracking 欄位。
- 新增 `__tests__/session-tracking.test.ts`，覆蓋 early stop、completion threshold、duration gap、pause / left app summary、events 與 local stats。
- 擴充 `__tests__/reflection-submit.test.tsx`，覆蓋微反思 tags / mood / completion 會送進 `completeSession`，並保留到 reward payload。

### Phase 2D - 後端 ingestion 與 contract test

目的：

- 確認 `session-complete` 對 Phase 2 tracking payload 的接收、normalize、保存與舊 client fallback。

驗收項目：

- 完成一次 focus session 後，可查到新增或確認後的 tracking data。
- `pause`、`left app` 既有資料不被破壞。
- 後端對缺少新欄位的舊 client 有合理 fallback。

Phase 2D 結果（2026-06-02）：

- 新增 `supabase/functions/session-complete/sessionContract.ts`，把 `session-complete` request normalize 抽成可測 helper。
- 舊 client 若缺少 Phase 2 tracking 欄位，後端會 fallback 到安全預設值：`pause_count = 0`、`pause_total_sec = 0`、`left_app_count = 0`、`left_app_total_sec = 0`、`events = []`、reflection 欄位為 `[]` / `null`。
- 後端會正規化 `task_id` 空字串為 `null`、clamp `completion_percent` / `mood_score`、過濾非法 `events`，並讓 `completion_percent >= 90` 覆蓋 `completed`。
- `session-complete` insert 使用 normalized request；optional tracking 欄位 schema cache error 時會移除 `distraction_reasons`、`completion_percent`、`mood_score`、`events` 後 fallback insert，保留舊 schema 相容性。
- 新增 `__tests__/session-complete-contract.test.ts`，覆蓋舊 client fallback、Phase 2 payload normalize、required field validation、optional schema fallback 判斷。

### Phase 2E - Dashboard / read-model readiness

目的：

- 讓新增 tracking data 能被 Stats aggregate、dashboard read-model 或後續 Phase 3 分類邏輯讀取。

驗收項目：

- `services/focoService.ts` 或 aggregate helper 能讀到 dashboard 所需 tracking 欄位。
- 能用最近多次 session aggregate 產出分心原因標籤統計、最適專注長度推薦的輸入資料。
- 不要求本階段完成 dashboard UI，只要求資料可查、可聚合。

Phase 2E 結果（2026-06-02）：

- 新增 `lib/focusTrackingReadModel.ts`，提供純函式 `buildFocusTrackingReadModel()` 聚合 Phase 2 tracking data。
- `getSessions()` select 已補 `planned_duration`、`pause_total_sec`、`left_app_total_sec`、`early_stop`、`completion_percent`、`mood_score`、`distraction_reasons`、`events`，讓 Stats / Phase 3 helper 後續可直接讀完整 session signals。
- 新增 `services/focoService.getFocusTrackingReadModel(userId, limit)`，從最近 sessions 讀取 dashboard 所需 tracking 欄位，回傳平均完成度、平均品質分、pause / left app totals、分心原因排行、duration bucket 與 `recommended_duration_min`。
- 新增 `__tests__/focus-tracking-read-model.test.ts` 與擴充 `__tests__/foco-service.test.ts`，覆蓋 aggregate 輸出與 service select 欄位。
- 本階段未新增 dashboard UI、未新增 read-model table、未修改 `quality_score` / XP / 分類公式。

可能目標檔案：

- Focus timer 相關畫面。
- Session complete payload 組裝處。
- `services/focoService.ts`
- `supabase/functions/session-complete/index.ts`
- sessions / reflections / event log 相關資料表。

整體驗收項目：

- Phase 2D 完成後，一次 focus session 可查到契約定義的 tracking data。
- Phase 2D 完成後，`pause`、`left app` 既有資料不被破壞。
- Phase 2E 完成後，新增或確認後的資料能被 Stats aggregate、dashboard read-model 或後續 Phase 3 分類邏輯讀取。
- Phase 3 才調整 scoring / classification，Phase 2 不直接改使用者可見分數。

## Phase 3 - 專注人格分類優化

目的：

- 將 Stats 上的長期專注人格從「多筆單次 `focus_type_result` 計數」改成「多維 session aggregate 推導」。
- 納入 completion、quality、interruptions、reflection、task context、time pattern 等資料，降低單次 session 波動。
- 讓人格描述更具體：不只顯示 DISC label，還要能說明「為什麼是這型」、「優勢」、「風險」與「下一步建議」。

Source of truth 初判：

- 單次 session 儲存與 XP / `quality_score` 仍由 `supabase/functions/session-complete/index.ts` 管理。
- 目前 `calcFocusType()` 只看 `completed`、`pause_count`、`left_app_count`、`quality_score`，只能算單次 session style，不足以代表長期人格。
- 目前 Stats 的 `buildDiscData()` 只統計歷史 `focus_type_result` 比例；Phase 3 應改由 aggregate helper 產生 radar score 與 dominant personality。
- `app/(app)/analysis.tsx` 仍維持 quality-score-based，不新增單次 DISC label。

分類資料模型：

| 類別 | 欄位 / signal | 用途 |
| --- | --- | --- |
| 完成可靠度 | `completed`、`early_stop`、`completion_percent`、`actual_duration / planned_duration` | 判斷是否能穩定收尾，避免只看 timer 是否跑完 |
| 專注連續性 | `pause_count`、`pause_total_sec`、`left_app_count`、`left_app_total_sec`、`events` | 區分短暫調整、長時間離開 app、頻繁切換 |
| 品質趨勢 | `quality_score` 平均、最近趨勢、變異程度 | 區分長期穩定高品質與單次高分 |
| 自評與狀態 | `mood_score`、`completion_percent`、自評和客觀完成比例落差 | 找出高完成但低自評、低完成但高自信等模式 |
| 分心模式 | `distraction_reasons` 頻率與多樣性 | 做「分心模式」說明，不直接把單次 tag 當人格 |
| 任務脈絡 | task category、task title group、planned duration bucket | 區分不同任務類型下的專注表現 |
| 時間節奏 | `started_at` time-of-day、週間 / 週末、session 間隔 | 判斷固定節奏、最佳時段與波動性 |

分類窗口：

- Recent window：最近 5 到 8 次 session，用於目前主導人格與趨勢。
- Baseline window：最近 20 到 30 次 session；資料不足時退回全部歷史 session，用於 radar 分布與長期穩定度。
- Minimum confidence：少於 3 次 session 時只顯示「初步觀察」，不給強人格結論。
- Outlier guard：單次 session 的權重不得讓 dominant personality 直接翻轉；除非 recent window 中至少 2 到 3 次都呈現同方向變化。

人格輸出建議：

| DB key | 使用者可見名稱 | 判斷重點 | 描述方向 |
| --- | --- | --- | --- |
| `conscientiousness` | 深度精準型 | 高 `quality_score`、高完成度、低中斷、低自評落差 | 重視品質與準備，適合深度工作；風險是過度追求完美或啟動較慢 |
| `dominance` | 目標推進型 | 完成率高、實際 / 計畫比例高、中斷後恢復快 | 以結果為導向，能快速推進；風險是過度硬撐、忽略休息 |
| `steadiness` | 節奏穩定型 | 時段固定、duration variance 低、品質波動小、長期規律 | 靠 routine 累積成果；風險是面對突發變更時彈性較低 |
| `influence` | 靈感探索型 | 任務 / 時段變化大、分心 tag 多樣、仍能完成或回收成果 | 擅長探索與連結想法；風險是容易被外部刺激拉走，需要明確 session anchor |

輸出結構：

- `dominantType`：目前主導人格。
- `confidence`：`low` / `medium` / `high`，由 session 數、資料完整度、分數差距決定。
- `typeScores`：四型 0 到 100 分，用於 Stats radar；不再直接等於歷史 label 計數。
- `reasonChips`：例如「最近 6 次完成率 83%」、「中斷總時長偏低」、「最佳時段集中在早上」。
- `riskSignals`：例如「長時間離開 app 偏高」、「completion 自評與客觀完成比例落差大」。
- `recommendation`：一段短建議，例如推薦 session 長度、適合時段、分心前置處理。

非目標與限制：

- 不改 XP 公式；XP values 仍由後端管理。
- 不把所有 Phase 2 tracking 欄位直接塞進單次 `quality_score`；只允許保守納入客觀中斷強度與完成度校準。
- 不讓單次 Analysis / Reward 顯示 DISC label。
- 不把「分心原因」直接命名成負面人格；它只能作為 risk / context signal。
- 不要求 Phase 3 一次新增 dashboard read-model table；若 sessions 查詢已足夠，先用 helper 聚合。

### Phase 3A-0 - Quality Score 公式評估與保守修正

目的：

- 評估 Phase 2 新增 tracking signals 是否應影響單次 `quality_score`，並只做可解釋、低風險的公式修正。
- 保持 XP 公式不變；若 `quality_score` 改變，XP 只透過既有 multiplier 間接受影響。
- 避免把主觀或 context signals 直接變成扣分，降低使用者被錯誤懲罰的風險。

可能目標檔案：

- `supabase/functions/session-complete/index.ts`
- `services/focoService.ts`
- `__tests__/foco-service.test.ts`
- `README.md`

公式調整方向：

1. 納入 `pause_total_sec`，讓短暫多次暫停與長時間暫停有不同扣分。
2. 將 `left_app_total_sec` 從單一門檻扣分改成漸進式中斷強度扣分，避免離開 3 分鐘與 20 分鐘被視為相同。
3. 重新評估 `completion_percent` 與 `actual_duration / planned_duration` 的關係，避免完全由自評完成度覆蓋客觀完成比例。
4. `mood_score` 不直接影響 `quality_score`；只作為 Stats / recommendation / risk signal。
5. `distraction_reasons` 不直接影響 `quality_score`；只作為 reason chips、risk signals 或長期分心模式統計。
6. `events` 不直接進公式；只用於 timeline、debug 或必要時驗證 summary 欄位合理性。

驗收項目：

- `quality_score` 公式仍維持 0 到 100，且低中斷、高完成 session 不會被新權重意外壓低。
- `pause_total_sec` / `left_app_total_sec` 的影響可由 tests 清楚驗證。
- `mood_score`、`distraction_reasons` 不會直接改變單次分數。
- README scoring 說明與 backend-owned scoring / frontend payload validation 保持一致。

Phase 3A-0 結果（2026-06-02）：

- `session-complete` 的 `calcQualityScore()` 改為同時考量反思自評與客觀計時比例：有 `completion_percent` 時使用 70% 自評 + 30% `actual_duration / planned_duration`，避免自評完全覆蓋客觀完成比例。
- 新增 `pause_total_sec` 漸進扣分：每滿 120 秒扣 3 分，最多扣 9 分；原本 `pause_count` 每次扣分仍保留。
- `left_app_total_sec` 從單一 120 秒門檻改為漸進扣分：每滿 60 秒扣 5 分，最多扣 20 分；原本 `left_app_count` 每次扣分仍保留。
- frontend reward / score validator 與 README 說明已同步；`mood_score`、`distraction_reasons`、`events` 仍不直接影響單次 `quality_score`。
- 更新 `__tests__/foco-service.test.ts` 覆蓋 frontend 只驗證 backend score payload，不再重算 domain score。

### Phase 3A - 分類模型契約與 helper

目的：

- 建立可測試的專注人格 aggregate helper，先脫離 UI 實作公式。

可能目標檔案：

- `lib/focusPersonality.ts` 或 `lib/focusClassification.ts`
- `types/index.ts`
- 相關 helper test

流程：

1. 定義 `FocusPersonalityInput`、`FocusPersonalityResult`、`FocusPersonalityTypeScore`。
2. 將 recent window、baseline window、minimum confidence、outlier guard 寫成純函式。
3. 設計每個人格的 score rule，至少納入完成可靠度、專注連續性、品質趨勢與自評狀態。
4. 分心 tag、任務脈絡、時間節奏先作為 `reasonChips` / `riskSignals`，避免樣本數不足時過度主導分類。

驗收項目：

- helper 可在沒有 React / Supabase 的情況下單元測試。
- 少於 3 筆 session 時回傳 low confidence 與初步觀察。
- 單次極端 session 不會直接翻轉 dominant personality。

Phase 3A 結果（2026-06-03）：

- 新增 `lib/focusPersonality.ts`，提供純函式 `buildFocusPersonality()`，輸入最近 sessions，輸出 `dominantType`、`confidence`、`typeScores`、`typeScoreList`、`reasonChips`、`riskSignals` 與 `recommendation`。
- helper 先聚合 recent window，並以完成可靠度、客觀完成比例、品質分、品質穩定度、中斷次數 / 秒數、反思覆蓋度、自評與客觀落差、近期趨勢等 signals 推導四型 0 到 100 分。
- 少於 3 筆 session 會回傳 `low` confidence 與初步觀察 risk / recommendation，避免過早下長期人格結論。
- 已加入 outlier guard：若最新單筆 session 造成 dominant type 改變，必須最近 3 筆中至少 2 筆支持同方向，否則沿用去掉最新 session 後的 dominant type。
- 新增 `__tests__/focus-personality.test.ts`，覆蓋低樣本、純函式 aggregate 輸出、分數範圍與單次極端 session 不翻轉 dominant personality。

### Phase 3B - Stats aggregate 接線

目的：

- 讓 Stats 用 Phase 3A helper 的 aggregate result，而不是只統計 `focus_type_result`。

可能目標檔案：

- `app/(app)/stats.tsx`
- `services/focoService.ts`
- `types/index.ts`

流程：

1. 擴充 session select / `SessionRecord`，補足 `planned_duration`、`pause_total_sec`、`left_app_total_sec`、`completion_percent`、`mood_score`、`distraction_reasons`、`events`、`started_at`、task category。
2. 將 `buildDiscData()` 改成使用 helper 的 `typeScores`。
3. 將 `getDominantType()` 改成讀 helper 的 `dominantType` 與 `confidence`。
4. 保留舊 `focus_type_result` 作為 backward-compatible fallback，但不再作為主分類依據。

驗收項目：

- Stats radar 與 dominant card 來自同一個 aggregate result。
- 舊資料缺少 optional 欄位時仍可顯示 fallback。
- Analysis / Reward 單次頁面行為不變。

Phase 3B 結果（2026-06-03）：

- `app/(app)/stats.tsx` 已接上 Phase 3A `buildFocusPersonality()`；Stats radar 由 helper 的 `typeScores` 轉為 0 到 1 比例顯示，不再直接使用歷史 `focus_type_result` 計數作為主分類來源。
- dominant card 改讀 aggregate `dominantType` 與 `confidence`，badge 顯示主型分數與 confidence。
- 保留 legacy fallback：若 sessions 完全缺少 aggregate personality signals，仍以舊 `focus_type_result` 比例顯示，且 confidence 為 `low`。
- `getSessions()` 既有 select 已包含 `planned_duration`、`pause_total_sec`、`left_app_total_sec`、`completion_percent`、`mood_score`、`distraction_reasons`、`events`、`started_at`，本階段不需改 service。
- Analysis / Reward 單次頁面未修改。

### Phase 3C - 人格描述與建議文案

目的：

- 將「DISC 名稱」升級成使用者能理解的專注人格摘要。

可能目標檔案：

- `app/(app)/stats.tsx`
- `app/(app)/disc-detail.tsx`
- 人格文案 config / constants

流程：

1. 更新四型名稱、tagline、description、strengths、watchout。
2. dominant card 顯示主導人格、confidence、reason chips，不只顯示百分比。
3. detail 頁說明改成「FOCO 依多次 session 的完成可靠度、專注連續性、反思資料與節奏推導」，不再寫成每次 session 後直接判斷人格。
4. 建議文案需避開原始 XP、單次 DISC、過度診斷式語氣。

驗收項目：

- 使用者能從 Stats 看懂自己為什麼被歸到該型。
- 四型描述比目前 DISC label 更具體，且不把 `influence` 寫成單純分心或失敗。
- 文案符合繁體中文語氣。

Phase 3C 結果（2026-06-03）：

- 新增 `lib/focusPersonalityCopy.ts` 作為四型共用文案 config，包含中文名稱、英文名稱、tagline、description、strengths 與 watchout。
- Stats dominant card 改顯示中文主型名稱、confidence label、人格描述、reason chips、下一步建議與首要 risk signal，讓使用者能理解分類原因。
- `disc-detail` 改用同一份文案 config，說明改為 FOCO 依多次 session 的完成可靠度、專注連續性、反思資料與節奏推導長期傾向。
- `influence` 文案改成「彈性探索型」，描述反思調整與處理變動，不把它寫成分心或失敗。
- 文案未新增 raw XP 顯示，也未把單次 session 當成人格判斷。

### Phase 3D - 測試與回歸驗證

目的：

- 防止分類再次變成單次 session 決定，並確保舊資料與新資料都能顯示。

測試案例：

- 最近 1 筆異常高 / 低品質 session 不應完全翻轉人格。
- 最近 5 到 8 筆出現明顯趨勢時，dominant personality 可合理改變。
- 少於 3 筆 session 時顯示 low confidence，不顯示誤導性結論。
- optional 欄位缺失時仍能 fallback。
- `distraction_reasons` 只影響 risk / reason，不單獨決定人格。
- Stats aggregate 可產生 stable `typeScores`，四型分數在 0 到 100 範圍內。

手動驗收：

- Stats 頁顯示 aggregate 專注人格、reason chips、radar。
- `disc-detail` 文案與 Stats 主導人格一致。
- Analysis / Reward 單次 session 頁仍不顯示 DISC type label。

Phase 3D 結果（2026-06-03）：

- 擴充 `__tests__/focus-personality.test.ts`，覆蓋 Phase 3D 測試案例：單次極端 session 不翻轉、最近 8 筆趨勢可合理改變 dominant、少於 3 筆為 low confidence、optional 欄位缺失仍 fallback、`distraction_reasons` 不單獨決定人格、`typeScores` 穩定落在 0 到 100。
- `npm.cmd test -- --runInBand __tests__/focus-personality.test.ts` 通過，6 tests passed。
- `npm.cmd run typecheck` 通過；Analysis / Reward 單次頁本階段未修改。
- Manual smoke 仍需實機或模擬器確認 Stats / `disc-detail` 實際視覺呈現。

### Phase 3E - 人格類型 UI 優化計畫

目的：

- 優化 Stats 人格類型區塊的可讀性與資訊層級，讓使用者更容易看懂相似度、confidence、reason chips、risk signal 與建議文字。
- 修正目前右上角「幾% 相似」小圖示字體色系太明亮、看不清楚的問題。
- 重新整理數據和文字呈現，避免同一張 card 同時塞太多資訊但又缺少主次。

已知問題：

- 右上角顯示相似度 / confidence 的 badge 背景與文字色系過亮，對比不足。
- 相似度百分比、confidence、人格描述、reason chips、risk signal、recommendation 目前都在同一區塊，資訊層級需要重新排序。
- Radar、dominant card 與 detail 入口之間的關係可以更清楚，例如讓使用者知道「百分比是 aggregate type score，不是單次 session 準確率」。

可能目標檔案：

- `app/(app)/stats.tsx`
- `styles/statsScreen.styles.ts`
- `lib/focusPersonalityCopy.ts`
- `app/(app)/disc-detail.tsx`，若 detail 文案也需配合說明相似度 / confidence

流程：

1. 先檢查 Stats 人格類型 card 在 light / dark theme 的實際對比，特別是右上角相似度 badge。
2. 將 badge 拆成清楚的 visual hierarchy：主數字、confidence label、輔助說明分開排版，不把所有文字塞在同一顆 chip。
3. 調整 badge 背景 / border / text token，避免使用過亮的 personality color 作為主要文字色。
4. 將 reason chips、risk signal、recommendation 分成可掃描的區塊；保留最多 2 到 3 個 reason chips，避免文字擁擠。
5. 補一行短說明，說明相似度來自最近多次 session 的 aggregate signals，不是單次 session label。
6. 檢查不同 dominant type、`low` confidence、legacy fallback、沒有 session 等狀態下的版面。

驗收項目：

- 右上角相似度 / confidence badge 在 light / dark theme 下都清楚可讀。
- 使用者能分辨主型名稱、相似度、confidence、reason chips、risk / recommendation 的資訊層級。
- 小螢幕上文字不溢出、不互相遮擋，badge 不因長文字擠壓 dominant title。
- `low` confidence 與 legacy fallback 狀態不會顯示過度肯定的結論。
- UI 不顯示 raw XP，也不在 Analysis / Reward 單次頁新增 DISC label。

Phase 3E 結果（2026-06-03）：

- Stats 人格類型 card 已新增獨立相似度 panel，將主數字、confidence label 與 aggregate signals 說明分層顯示。
- 舊的右上角亮色相似度 badge 已在樣式中隱藏，避免使用過亮 personality color 作為主要文字色。
- 新相似度 panel 使用 theme `ink` / `inkSoft` / panel border tokens，提升 light / dark theme 的文字對比與可讀性。
- 補上「相似度依最近多次 session 的 aggregate signals 推導，不是單次 session label」的說明，降低使用者誤解。
- `npm.cmd run typecheck` 通過；本階段未修改 Analysis / Reward 單次 session 頁，也未新增 raw XP 顯示。

## Phase 4 - 鍵盤遮擋輸入區塊

目的：

- 修正輸入時鍵盤擋住頁面區塊的問題，讓表單或輸入欄位能往上推並保持可操作。

可能目標檔案：

- 登入 / 註冊畫面。
- Profile setup 畫面。
- Focus setup / task input。
- Reflection 表單。
- 共用 layout / background / card wrapper。

流程：

1. 先列出所有會輸入文字或數值的畫面。
2. 分別檢查 iOS 與 Android 鍵盤行為。
3. 優先使用既有 layout pattern；若沒有，再導入共用 keyboard avoiding wrapper。
4. 避免為單一畫面硬塞 magic number，除非平台差異已確認只能局部處理。
5. 做 manual smoke，確認鍵盤彈出後：
   - 當前輸入欄位可見。
   - 主要 submit / next button 可到達。
   - FrostCard / AppBackground 視覺不破版。

驗收項目：

- 登入、註冊、profile setup、task input、reflection input 在鍵盤彈出時不被遮住。
- 使用者可以完成輸入與送出。
- iOS / Android 差異已記錄。
- 前三個 bug 的關鍵驗證仍通過。

## Phase 5 - 新增三項體驗 Bug

目的：

- 先把新發現的三個使用者可見 bug 收斂成可診斷、可驗收的 A/B/C 計畫；本階段目前只規劃，不實作。
- 修復時避免把動畫效能、Focus pause 狀態與 task persistence 混在同一個 patch，除非診斷後確認共用 root cause。

### Phase 5A - 快速滑動寵物卡時的流暢度優化

使用者可見症狀：

- Home / pet selection 相關寵物卡一般左右滑動已算順，但使用者快速連續左右滑時仍會出現卡頓、吸附不穩或短暫掉幀。
- 問題重點不是功能壞掉，而是 swipe feedback 沒有跟上手勢速度，導致體感不夠流暢。

初步診斷方向：

1. 先重現「快速左右滑」場景，分辨卡頓發生在 drag 期間、snap 回正期間、連續 momentum、或選取狀態更新後。
2. 檢查 Home 大型寵物 carousel 是否在 scroll frame 內觸發多餘 React render，特別是 `PetRenderer`、`pets.find()`、Touchable press state、store selector 與 chat/task 區塊是否被一起重算。
3. 檢查目前 `Animated.ScrollView` 的 `decelerationRate`、`snapToInterval`、`disableIntervalMomentum`、`scrollEventThrottle` 與 scroll end handler 是否讓快速滑動變成多次補正。
4. 用手動 smoke 記錄 iOS / Android / Expo Go 的體感差異；必要時再補 React DevTools / console 計數，只量目標 carousel，不做全頁 profiler。

建議實作方向：

1. 優先把滑動體驗改成更明確的 page/snap interaction：快速滑動時一次穩定前進或後退一張，避免 momentum 連續觸發多次 state sync。
2. 將 active pet / selected index 的 state 更新延後到 `onMomentumScrollEnd` 或明確 snap 完成後；drag 期間只跑 native-driven translate / scale / opacity，避免每一幀更新 React state。
3. 將卡片資料前處理成 memoized view model，例如 pet level lookup map，避免每個 render 重新對每張卡做 `pets.find()`。
4. 限制重型 pet renderer 的工作量：至少保留目前只 render focused pet 的策略，並評估是否預先保留左右鄰近一張的 lightweight preview，讓快速切換時不需要等完整 renderer cold start。
5. 若 `Animated.ScrollView` 仍無法穩定處理快速 swipe，第二順位再改成 `react-native-gesture-handler` + `react-native-reanimated` 的 carousel：用 shared value 驅動位置與 scale，React state 只在 snap 完成後同步。

驗收項目：

- 一般滑動與快速連續左右滑都能穩定吸附到正確寵物，不出現明顯卡頓、跳動或半張卡停住。
- 快速 swipe 時畫面 feedback 先跟手勢走，選取狀態與 detail modal press 行為在 snap 完成後仍正確。
- 切換寵物後選取狀態正確，且不破壞 Liquid Glass card 視覺。
- 不引入 raw XP 顯示，也不改變 pet level-up reward 規則。

Phase 5A 結果（2026-06-05）：

- Root cause：Home 大型寵物 carousel 在快速 swipe 時可能同時遇到 slow deceleration、drag-end fallback 過早 settle，以及每張卡 render 時重複掃 `pets.find()` / 掛載大型 `PetRenderer` 的成本。
- 修正：將 carousel deceleration 改為 `fast`、scroll event throttle 降為 16ms，快速 swipe 時不在 `onScrollEndDrag` 用舊 offset 提前 settle，改等 momentum end；低速拖曳才保留 fallback。
- Render budget：將 real pet pool 與 pet level lookup memoized，卡片 render 時不再逐張掃 `pets`；大型 `PetRenderer` 只掛載目前 active pet 前後兩張，降低快速左右滑時的 JS / renderer 壓力。
- 驗證：`npm.cmd run typecheck` 通過。
- 未修改 `quality_score` / XP 公式，也未新增 raw XP 顯示。

### Phase 5B - Pause 按下去的時候會需要比較長的時間加載

使用者可見症狀：

- Focus timer 按下 Pause 後，畫面或狀態切換需要較長時間才完成，造成像是在加載或卡住。

初步診斷方向：

1. 確認延遲發生在按下 Pause 到 UI 變成 paused、timer 停止、tracking event 寫入，或 navigation / modal state。
2. 檢查 pause handler 是否同步做了過重計算、store 寫入、音效 / 動畫切換、或非必要 async work。
3. 保留 Phase 2 tracking 語意：`pause` event 與 `pause_total_sec` 要準確，但 UI 回饋應先即時呈現。

驗收項目：

- 按下 Pause 後 UI 狀態能立即回饋，timer 不再繼續倒數。
- Resume 後 timer、pause count、pause total 仍正確。
- 不改動 `quality_score` / XP 公式；如需驗證 reward flow，仍以 `session-complete` 回傳為準。

Phase 5B 結果（2026-06-04）：

- Root cause：Focus pause / resume press handler 會在同一個 press frame 內同時觸發音效、BGM pause / resume 與本地通知排程 side effects；雖然 timer state 是同步更新，但這些 side effects 可能讓 UI 回饋體感變慢。
- 修正：將 pause / resume timer state 更新保留在 handler 最前面，並把 `playToggle()`、`bgmService.pause()` / `resume()`、`cancelFocusTimerEnd()` / `scheduleFocusTimerEnd()` 延後到下一個 paint frame 執行。
- Regression test：新增 `__tests__/use-timer-pause.test.ts`，覆蓋 Pause 後 state 立即變 paused、秒數停止、pause event 寫入，以及 Resume 後 `pauseTotalSec` 與事件序列仍正確。
- 驗證：`npm.cmd test -- use-timer-pause.test.ts --runInBand` 通過；`npm.cmd run typecheck` 通過。
- 未修改 `quality_score` / XP 公式，也未改動 Phase 2 tracking 語意。

### Phase 5C - 在 My Task 新增 task 之後不會出現在 My Task 之中

使用者可見症狀：

- 使用者在 My Task 新增 task 後，新增項目沒有出現在 My Task 列表中。

初步診斷方向：

1. 確認新增 task API / Supabase insert 是否成功，以及 response 是否包含新 task id。
2. 檢查 My Task 列表資料來源、filter 條件、排序、pagination / cache / store refresh 是否漏掉新項目。
3. 分開確認新增成功但 UI 未刷新、insert 寫入失敗、或 task 被錯誤歸到其他狀態。

修復結果：

- `app/(app)/missions/index.tsx` 的 My Task 新增成功後，除了寫入 `taskStore.addTask()`，也會切到新增 task 實際所屬的 `category` tab。
- root cause 是新增 task 成功寫入 store，但 My Task 畫面仍停在原本 tab；例如在 Deadline tab 新增沒有 deadline 的 task 時，該 task 被正確歸到 Daily tab，卻被當前 tab filter 隱藏。
- 修復不改 `createTask()`、`getTasks()`、task schema、Home task list 或 Focus 選 task 的資料來源。

驗收項目：

- 新增 task 成功後，My Task 列表立即或在明確 refresh 後顯示該 task。
- task title、狀態、日期 / 排序符合既有 My Task 規則。
- Home / Focus 選 task 的資料來源不因修復而失去同步。

## Phase 6 - 整體回歸測試

目的：

- 確認四個既有 bug 與 Phase 5 三個新增 bug 的修正能在完整 app 流程中一起成立。

自動化測試：

- `npm.cmd run typecheck`
- `npm.cmd test -- --runInBand`

Manual smoke test 視 bug 範圍選跑：

- 登入 / 登出 / session restore。
- 註冊 / profile setup。
- Home 選寵物與任務設定。
- Focus 開始、暫停、繼續、結束。
- Focus 期間 background / foreground tracking。
- Reflection 表單送出。
- Reward 進度條 before -> after 動畫。
- Analysis 卡片只顯示 quality-score-based 結果，不顯示單次 DISC type。
- Stats aggregate 頁面仍能顯示 DISC radar。
- Day-log / calendar 若有受影響，需確認 session row 與日期切換正常。
- 登入、profile、task、reflection 輸入時鍵盤不遮住欄位與主要操作。
- 寵物卡滑動順暢，且選取狀態正確。
- Focus Pause / Resume 狀態切換即時，tracking totals 仍正確。
- My Task 新增後列表能顯示新 task。

驗收項目：

- 自動化測試通過，或失敗項目有明確非本次變更原因。
- 四個既有 bug 與 Phase 5 三個新增 bug 的 manual smoke test 結果已記錄。
- 未引入 raw XP 顯示或單次 session DISC label。

## Phase 7 - 文件、開發日誌與交付檢查

目的：

- 讓修復內容可追蹤，並避免 commit 混入無關檔案。

工作項目：

- 更新本文件的 bug 表格與各 Phase 狀態。
- 視需要更新 `docs/開發日誌.md`。
- Commit 前檢查：
  - `git status --short`
  - `git diff --stat`
  - `git diff --check`
- 只 stage 與四個 bug 修復相關的檔案。

建議 commit 方式：

- 如果四個 bug 彼此獨立，優先拆成多個小 commit。
- 如果四個 bug 共享同一 root cause，可以合併成一個 commit，但 commit message 要描述共同原因。

## 建議納入的流程

- 每修完一個 bug 先更新本文件狀態，不等到最後才補。
- 第一輪修正無效時，先回到診斷並更新 root cause 假設，再開始第二輪 patch。
- 若 bug 涉及 Supabase 回傳資料，保留一份 sanitized request / response 範例，避免只靠 UI 猜測。
- 若 bug 涉及動畫或畫面狀態，至少做一次真機或模擬器 manual smoke，因為單元測試通常無法完整覆蓋使用者感受。
- 若測試需要 mock store 或 route params，mock 應靠近測試案例，不新增全域 mock 除非多個測試都需要。

## 狀態追蹤

| Phase | 狀態 | 備註 |
| --- | --- | --- |
| Phase 0 - Triage 與基準確認 | 完成 | 已補重現矩陣與測試 baseline；runtime log / 截圖留到各修復 Phase 補 evidence |
| Phase 1 - Auth / Profile 流程錯誤 | 完成 | 已修正 profile source of truth 分裂並補 auth-profile regression test；仍需真機 smoke 登入 / 註冊 / restore |
| Phase 2A - 指標定義與資料契約 | 完成 | 已拆分 Phase 2A-2E；本階段只定義 tracking contract，不改 scoring / XP / UI |
| Phase 2B - 儲存設計與 migration | 完成 | 已確認 sessions 欄位足夠；新增 tracking storage migration、events jsonb validation；暫不新增 session_events table |
| Phase 2C - 前端 instrumentation | 完成 | 已補 Focus tracking contract helper、Reflection tracking submit 與 focused tests |
| Phase 2D - 後端 ingestion 與 contract test | 完成 | 已補 session-complete request normalize、舊 client fallback 與 backend contract tests |
| Phase 2E - Dashboard / read-model readiness | 完成 | 已補 tracking aggregate helper、service read-model 與 focused tests，不新增 UI |
| Phase 3A-0 - Quality Score 公式評估與保守修正 | 完成 | 已同步 backend / frontend validator / README；納入 `pause_total_sec`、漸進式 `left_app_total_sec` 與 completion blend，不直接使用 mood / distraction tags 扣分 |
| Phase 3A - 分類模型契約與 helper | 完成 | 已新增 `buildFocusPersonality()`、confidence、typeScores、reason / risk / recommendation 與 outlier guard |
| Phase 3B - Stats aggregate 接線 | 完成 | Stats 已改用 helper 的 `typeScores` / `dominantType` / `confidence`，並保留舊資料 fallback |
| Phase 3C - 人格描述與建議文案 | 完成 | 已補四型中文文案 config、Stats reason chips / recommendation、detail 頁 aggregate 說明 |
| Phase 3D - 測試與回歸驗證 | 完成 | 已擴充 focus personality regression tests；typecheck 與 focused tests 通過，manual smoke 待實機確認 |
| Phase 3E - 人格類型 UI 優化計畫 | 完成 | 已改為獨立相似度 panel，改善 badge 對比、數據層級與 aggregate signals 說明 |
| Phase 4 - 鍵盤遮擋輸入區塊 | 已完成實作 | 已補 login / signup / profile / Home task modal / reflection 的 keyboard avoiding 或 scroll 行為；需 iOS / Android manual smoke |
| Phase 5A - 快速滑動寵物卡時的流暢度優化 | 已完成實作 | 已優化 Home carousel 的 fast snap 行為、快速 swipe settle 時機、pet level lookup memoization 與大型 PetRenderer 掛載範圍；typecheck 通過，仍需真機快速左右滑 smoke |
| Phase 5B - Pause 按下去的時候會需要比較長的時間加載 | 已完成實作 | 已讓 timer state 先即時更新，音效 / BGM / 通知 side effects 延後到下一個 paint frame；focused test 與 typecheck 通過，仍需真機 smoke |
| Phase 5C - My Task 新增 task 後不會出現在 My Task 中 | 已完成實作 | My Task 新增成功後會寫入 task store，並切到新 task 的 category tab，避免新增成功但被目前 tab filter 隱藏；typecheck 通過，仍需真機 smoke |
| Phase 6 - 整體回歸測試 | 未開始 | 待補 |
| Phase 7 - 文件、開發日誌與交付檢查 | 未開始 | 待補 |
