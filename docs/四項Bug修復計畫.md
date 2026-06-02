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
| Bug 3 - 輸入時鍵盤遮住頁面區塊 | 使用者輸入時，鍵盤會擋住表單或按鈕 | 鍵盤彈出時頁面應往上推，仍能看到正在輸入的欄位與主要操作 | 畫面區塊被鍵盤遮住 | 1. 在 login email / password 欄位叫出鍵盤。2. 在 signup email / password 欄位叫出鍵盤。3. 在 profile setup 表單叫出鍵盤。4. 在 Home 任務輸入欄叫出鍵盤。5. 在 Reflection 文字輸入欄叫出鍵盤。6. 驗證主要 CTA 未被鍵盤遮住且可點擊 | iOS / Android 鍵盤行為需分開驗證；Phase 0 尚未跑 simulator / 真機 | Phase 0 文件化重現範圍；Phase 4 需補 before / after 截圖或 manual smoke 結果 |
| Bug 4 - 分類邏輯不穩或不夠準 | session 分類結果需要優化 | 分類可參考最近 3 到 5 次專注平均，降低單次 session 波動；單次 session 結果仍以 `quality_score` 驅動 | 目前分類可能過度依賴單次資料 | 1. 準備同一使用者最近多筆 session。2. 建立一筆異常高或異常低品質 session。3. 進入 Analysis / Stats。4. 檢查分類是否因單次異常完全翻轉。5. 確認單次 session 畫面不顯示 DISC label | Stats / Analysis 相關流程；Phase 0 僅完成 source-of-truth 初查 | 已知相關入口：`app/(app)/analysis.tsx`、`app/(app)/stats.tsx`、`services/focoService.ts` 的 session 讀取；Phase 3 補公式 evidence |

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

### Phase 2E - Dashboard / read-model readiness

目的：

- 讓新增 tracking data 能被 Stats aggregate、dashboard read-model 或後續 Phase 3 分類邏輯讀取。

驗收項目：

- `services/focoService.ts` 或 aggregate helper 能讀到 dashboard 所需 tracking 欄位。
- 能用最近多次 session aggregate 產出分心原因標籤統計、最適專注長度推薦的輸入資料。
- 不要求本階段完成 dashboard UI，只要求資料可查、可聚合。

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

## Phase 3 - 分類邏輯優化

目的：

- 優化 session / 使用者狀態分類邏輯，參考最近幾次專注平均，降低單次 session 的偶然波動。

假設：

- 單次 session 的 quality、distraction、completion、pause / left app 不應直接決定長期分類。
- DISC 類型仍只應出現在 Stats aggregate，不回到單次 session 結果頁。
- 分心類型人格屬於 Phase 3 或後續分類優化，不放進 Phase 2 data pipeline；Phase 2 只提供它需要的 tracking inputs。

可能目標檔案：

- 分類 / analysis helper。
- Stats aggregate 計算。
- Analysis card 資料組裝處。
- `services/focoService.ts`
- 相關測試檔。

流程：

1. 找出目前分類公式與 source of truth。
2. 定義最近 N 次 session 的窗口，初步建議 N = 3 到 5，實作前用資料可得性決定。
3. 將分類輸入拆成：
   - 單次 session 結果：只影響本次 Analysis / Reward。
   - 最近 session 平均：影響 Stats aggregate 或趨勢分類。
4. 評估分心類型人格是否應由 interruption metrics、reflection tags、completion trend 等 aggregate data 推導。
5. 補分類 helper 的 unit test：
   - 單次異常值不應完全翻轉分類。
   - 最近 session 平均有明顯趨勢時，分類應跟著變化。
   - session 數不足時有 fallback。

驗收項目：

- 分類邏輯可用最近幾次專注平均。
- 新使用者或 session 數不足時不會 crash，也不顯示誤導性結論。
- 單次 session 畫面仍不顯示 DISC type label。
- 分心類型人格若納入，必須使用 aggregate data，不依賴單次 session 波動。
- Stats aggregate 的分類結果有測試覆蓋。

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

## Phase 6 - 整體回歸測試

目的：

- 確認四個 bug 的修正能在完整 app 流程中一起成立。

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

驗收項目：

- 自動化測試通過，或失敗項目有明確非本次變更原因。
- 四個 bug 的 manual smoke test 結果已記錄。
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
| Phase 2D - 後端 ingestion 與 contract test | 未開始 | 確認 session-complete normalize、保存與舊 client fallback |
| Phase 2E - Dashboard / read-model readiness | 未開始 | 讓 Stats / dashboard 可讀取 tracking data，不要求先做 UI |
| Phase 3 - 分類邏輯優化 | 未開始 | 參考最近 3 到 5 次專注平均 |
| Phase 4 - 鍵盤遮擋輸入區塊 | 未開始 | 需 iOS / Android manual smoke |
| Phase 6 - 整體回歸測試 | 未開始 | 待補 |
| Phase 7 - 文件、開發日誌與交付檢查 | 未開始 | 待補 |
