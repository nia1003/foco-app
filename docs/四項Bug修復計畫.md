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
| Bug 2 - 專注追蹤數據不足 | 目前 session 只追蹤 `pause`、`left app` | 能追蹤更完整且可分析的專注事件或統計資料，且新增資料可被 session-complete、Stats 或後續分類讀取 | 可用資料過少，後續洞察與分類不夠可靠 | 1. 建立任務並開始 Focus。2. 暫停 / 繼續至少 2 次。3. 將 app background 再 foreground。4. 完成本次 session 並送出 Reflection。5. 檢查送往 `session-complete` 的 payload 與 session row 是否只有 pause / left app 類資料 | iOS / Android 需分別確認 background / foreground tracking；Phase 0 僅完成 source-of-truth 初查 | 已知 source of truth：`app/(app)/focus.tsx` -> `types/SessionPayload` -> `supabase/functions/session-complete/index.ts`；Phase 2 補 payload / DB evidence |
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

- 擴充 session tracking data，讓後續洞察與分類不只依賴 `pause`、`left app`。

待確認的追蹤項目：

- pause 次數與總暫停時間。
- app background / foreground 次數與離開總時長。
- timer 是否提前結束或放棄。
- 實際專注時長與設定時長差距。
- reflection completion、mood、distraction reasons。
- 鍵盤輸入或 profile 行為不應被當作專注中 distraction，除非事件發生在 focus session 內。

可能目標檔案：

- Focus timer 相關畫面。
- Session complete payload 組裝處。
- `services/focoService.ts`
- `supabase/functions/session-complete/index.ts`
- sessions / reflections / event log 相關資料表。

流程：

1. 先盤點目前實際保存了哪些 tracking 欄位。
2. 決定最小事件 taxonomy，不把未來進階分析一次塞進本輪。
3. 確認資料應存在 session row、reflection row，或獨立 event log。
4. 若需要 migration，先寫出欄位與回填策略，再實作。
5. 補 payload contract test，確認前端送出的 tracking data 被後端接收與保存。

驗收項目：

- 完成一次 focus session 後，可查到新增 tracking data。
- `pause`、`left app` 既有資料不被破壞。
- 新增資料能被 Stats aggregate 或後續分類邏輯讀取。
- 後端對缺少新欄位的舊 client 有合理 fallback。

## Phase 3 - 分類邏輯優化

目的：

- 優化 session / 使用者狀態分類邏輯，參考最近幾次專注平均，降低單次 session 的偶然波動。

假設：

- 單次 session 的 quality、distraction、completion、pause / left app 不應直接決定長期分類。
- DISC 類型仍只應出現在 Stats aggregate，不回到單次 session 結果頁。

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
4. 補分類 helper 的 unit test：
   - 單次異常值不應完全翻轉分類。
   - 最近 session 平均有明顯趨勢時，分類應跟著變化。
   - session 數不足時有 fallback。

驗收項目：

- 分類邏輯可用最近幾次專注平均。
- 新使用者或 session 數不足時不會 crash，也不顯示誤導性結論。
- 單次 session 畫面仍不顯示 DISC type label。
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
| Phase 2 - 專注追蹤數據擴充 | 未開始 | 需確認資料表與 payload contract |
| Phase 3 - 分類邏輯優化 | 未開始 | 參考最近 3 到 5 次專注平均 |
| Phase 4 - 鍵盤遮擋輸入區塊 | 未開始 | 需 iOS / Android manual smoke |
| Phase 6 - 整體回歸測試 | 未開始 | 待補 |
| Phase 7 - 文件、開發日誌與交付檢查 | 未開始 | 待補 |
