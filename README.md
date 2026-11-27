# FOCO

> **English summary.** FOCO is a focus-companion mobile app in which a virtual pet grows as the user completes focus sessions. Each timed session earns XP and levels up the pet, turning "getting things done" into a game. The app tracks pauses and app switches during a session, prompts a short reflection afterward, and summarizes focus time, common distractions, and a working-style profile.
>
> It is written in TypeScript with React Native (Expo SDK 54) and expo-router, uses Supabase (PostgreSQL with row-level security and Deno edge functions) for scoring, XP, and session storage, renders a 3D pet with Three.js in a WebView, and runs type checks and EAS builds through GitHub Actions. FOCO was built as a team project at National Taiwan University (Spring 2026); a data-structures analysis of its design is in [nia1003/dsap_final](https://github.com/nia1003/dsap_final). Documentation below is in Traditional Chinese.

專注即成長 — 你的專注讓寵物升級。

## 專案簡介

FOCO 是一款以電子寵物為核心動力的專注 App。每次完成一段計時專注，寵物就會獲得 XP 並升級。讓「去做事」本身變成一種養成遊戲。

## 技術棧

| 項目 | 選用 |
|------|------|
| App 框架 | React Native + Expo SDK 54 |
| 導航 | expo-router v6 |
| 資料庫 | Supabase (PostgreSQL + Edge Functions) |
| 本地儲存 | AsyncStorage |
| 背景偵測 | React Native AppState |
| 截圖分享 | react-native-view-shot + expo-sharing |
| 儲存相簿 | expo-media-library |
| 3D 寵物 | Three.js r128（WebView 渲染） |
| CI/CD | GitHub Actions + EAS Build |

## 評分機制與 XP 系統

### 程式位置

| 用途 | 檔案 |
|------|------|
| 正式計分、XP、DISC、寫入 session、更新 pet | `supabase/functions/session-complete/index.ts` |
| 呼叫 Edge Function 與檢查回傳 reward payload | `services/focoService.ts` |
| session-complete 回傳契約測試 | `__tests__/foco-service.test.ts` |
| reflection 防重複送出測試 | `__tests__/reflection-submit.test.tsx` |

> Source of truth 是 `supabase/functions/session-complete/index.ts`。前端只用 `services/focoService.ts` 驗證 Edge Function 回傳的 reward / score payload，不再用 domain formula 重算 `quality_score`。

### Dashboard / Stats tracking fields

給 dashboard / Stats 開發者參考：Phase 2 tracking data 目前都存在 `sessions` row。讀取入口優先使用 `services/focoService.ts`，不要在 UI 裡重複手刻資料聚合。

| 用途 | 欄位 / helper | 說明 |
|------|---------------|------|
| Session list | `getSessions(userId)` | 讀回 session list，已包含 Phase 2 tracking 欄位，可供 Stats / Phase 3 aggregate 使用。 |
| Dashboard aggregate | `getFocusTrackingReadModel(userId, limit)` | 讀最近 N 筆 sessions 並回傳 aggregate，不直接改 UI。 |
| Aggregate helper | `buildFocusTrackingReadModel(sessions)` | Pure helper，位於 `lib/focusTrackingReadModel.ts`，可重用於 dashboard / Stats。 |

`sessions` tracking 欄位：

| 欄位 | 型別 | 來源 | Dashboard 用途 |
|------|------|------|----------------|
| `planned_duration` | number seconds | Focus timer | 設定的專注長度；可做 duration bucket。 |
| `actual_duration` | number seconds | Focus timer | 扣除 pause / left app 後的實際專注秒數。 |
| `pause_count` | number | Focus timer | 手動暫停次數。 |
| `pause_total_sec` | number seconds | Focus timer | 手動暫停累計秒數。 |
| `left_app_count` | number | AppState tracking | Focus running 時離開 app 的次數。 |
| `left_app_total_sec` | number seconds | AppState tracking | Focus running 時離開 app 的累計秒數。 |
| `events` | JSON array | Focus timer / AppState | Raw timeline；event type 只允許 `pause`、`resume`、`left_app`、`returned`，每筆有 numeric `at` timestamp。 |
| `completed` | boolean | Timer + Reflection | 本次是否達完成門檻；`completion_percent >= 90` 會覆蓋。 |
| `early_stop` | boolean | Focus timer | 使用者提前結束且未達完成門檻。 |
| `quality_score` | number 0-100 | `session-complete` | 單次 session 結果 UI 的主分數；不要當長期人格唯一依據。 |
| `completion_percent` | number 0-100 \| null | Reflection | 使用者自評完成度。 |
| `mood_score` | number 1-5 \| null | Reflection | 使用者自評心情。 |
| `distraction_reasons` | text[] | Reflection | 分心原因 tag ids，可做最近 N 次排行。 |
| `started_at` | ISO timestamp | Focus timer | 可做時段 / 節奏分析。 |
| `ended_at` | ISO timestamp | `session-complete` | 排序、區間查詢、streak / calendar 用。 |

`getFocusTrackingReadModel()` 目前回傳：

| 欄位 | 說明 |
|------|------|
| `session_count` | 聚合的 session 數量。 |
| `avg_completion_percent` | 平均完成度；缺 reflection 時用 `actual_duration / planned_duration` fallback。 |
| `avg_quality_score` | 平均 `quality_score`。 |
| `total_pause_sec` / `total_left_app_sec` | 最近 N 筆的中斷總秒數。 |
| `total_pause_count` / `total_left_app_count` | 最近 N 筆的中斷次數。 |
| `distraction_reason_stats` | `{ reason, count }[]`，依 count 排序。 |
| `duration_buckets` | 依 `planned_duration` 分桶，包含 session count、平均完成度、平均中斷秒數、平均品質分。 |
| `recommended_duration_min` | 目前先取完成度高、干擾低的 duration bucket；正式推薦文案留給後續 dashboard / Phase 3。 |

注意：

- Dashboard 可以顯示 aggregate / trend，但單次 session 畫面不要顯示 DISC label。
- 不要顯示 raw XP 數字，除非是寵物 level-up progress bar 的 before -> after。
- `focus_type_result` 是舊的單次分類 fallback；長期人格應由多筆 session aggregate 推導。

### Quality Score（0–100）

Quality Score 先算本輪完成比例：

- 有 `completion_percent` 時，用保守混合：`completion_percent / 100 * 0.7 + durationRatio * 0.3`
- 沒有 `completion_percent` 時，用計時比例：`actual_duration / planned_duration`，最高 1.0
- `planned_duration <= 0` 時，視為 1.0

計分公式：

| 條件 | 分數影響 |
|------|----------|
| 基礎分 | `round(completionRatio * 70)` |
| 完成任務 | `+15` |
| 暫停 | 每次 `-5`，最多扣 `20` |
| 暫停累計時間 | 每滿 120 秒 `-3`，最多扣 `9` |
| 切出 App | 每次 `-8`，最多扣 `25` |
| 切出 App 累計時間 | 每滿 60 秒 `-5`，最多扣 `20` |
| 提前放棄 `early_stop` | 直接回傳 `round(completionRatio * 40)` |

最後會 clamp 到 `0–100`。

### XP 計算

XP 先依實際專注時間取得 base：

| 實際時長 | base XP |
|---------|---------|
| 60 分鐘以上 | 60 |
| 45–59 分鐘 | 45 |
| 30–44 分鐘 | 30 |
| 20–29 分鐘 | 20 |
| 10–19 分鐘 | 12 |
| 10 分鐘以下 | 6 |

如果 `early_stop` 為 true，直接回傳 base XP。

否則使用 Quality Score 當乘數：

```ts
multiplier = 0.5 + qualityScore / 100
xpGained = max(round(base * multiplier), 1)
```

也就是：

| Quality Score | XP 乘數 |
|---------------|---------|
| 0 | 0.5x |
| 50 | 1.0x |
| 100 | 1.5x |

### 升級門檻

| 等級 | 累計 XP |
|------|--------|
| Lv.1 | 0 |
| Lv.2 | 100 |
| Lv.3 | 250 |
| Lv.4 | 500 |
| Lv.5 | 900（上限） |

## DISC 專注類型

DISC 目前只用在 Stats 的長期專注人格，不顯示在單次 Analysis / Reward 畫面。單次 session 結果仍由 `quality_score` 驅動；長期人格由 `lib/focusPersonality.ts` 的 `buildFocusPersonality()` 對最近多筆 sessions 做 aggregate 推導。

主要輸出：

| 欄位 | 說明 |
|------|------|
| `dominantType` | 目前主導專注人格。 |
| `confidence` | `low` / `medium` / `high`，依 session 數、資料完整度與分數差距決定。 |
| `typeScores` | 四型 0–100 分，用於 Stats radar 與相似度。 |
| `reasonChips` | 顯示分類原因，例如最近完成率、平均品質、中斷狀態或趨勢。 |
| `riskSignals` | 顯示需留意的長期訊號，例如中斷累計偏高或自評與客觀時長落差大。 |
| `recommendation` | Stats card 的下一步建議。 |

目前四型文案：

| 類型 key | UI 名稱 | 定位 |
|------|------|------|
| `conscientiousness` | 精準規劃型 | 重視品質與完成標準。 |
| `dominance` | 目標推進型 | 擅長用明確終點推進任務。 |
| `steadiness` | 穩定節奏型 | 靠固定節奏維持長期專注。 |
| `influence` | 彈性探索型 | 在變動情境中保持動能；不是分心或失敗的代稱。 |

分類 signals：

- 完成可靠度：`completed`、`completion_percent`、`actual_duration / planned_duration`。
- 專注品質：`quality_score`、近期品質趨勢、品質穩定度。
- 專注連續性：`pause_count`、`pause_total_sec`、`left_app_count`、`left_app_total_sec`。
- 反思與 context：`mood_score`、`distraction_reasons` 只作為 reason / risk signals，不單獨決定人格。
- Outlier guard：單次極端 session 不會直接翻轉人格；最近多筆同方向變化時，dominant personality 才會合理改變。
- Legacy fallback：舊資料若缺少 aggregate signals，Stats 仍可用舊 `focus_type_result` 比例顯示，但 confidence 會偏保守。

### 如何測這段

```bash
npm.cmd test -- --runInBand __tests__/focus-personality.test.ts
```

完整測試：

```bash
npm.cmd test -- --runInBand
```

## 分工

| 人 | 負責 |
|----|------|
| 曉蓮 | UI 設計 + Home、Pet Info 頁面 |
| 靖雯 | UI 設計 + Login、Signup、Analysis、Stats 頁面 |
| 禹丞 | Navigation 架構 + Timer 邏輯 + Reward 頁 |
| 亮節 | Supabase 設定 + Auth + DB Schema |
| 子寰 | Session Edge Function（XP 計算 + DISC 分類） |
| 艾蓁 | Tasks / Sessions / Pets CRUD API |

## 開發啟動

### 前提

- Node.js 20 LTS（Expo SDK 54 建議使用 Node 20/22 LTS；避免使用太新的 Current 版本）
- 手機安裝 **Expo Go**（[iOS](https://apps.apple.com/app/expo-go/id982107779) / [Android](https://play.google.com/store/apps/details?id=host.exp.exponent)）

### 步驟

**1. 安裝套件**

```bash
npm install
```

**2. 設定環境變數**

在根目錄建立 `.env`（不要 commit，向組員索取憑證）：

```
EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJh...
```

**3. 啟動 dev server**

```bash
npx expo start --lan --clear
```

**4. 在手機上開啟**

- **iOS**：用相機掃 QR Code
- **Android**：在 Expo Go 內掃 QR Code

> ⚠️ `--lan` 模式需要手機與電腦連同一個 WiFi。若在不同網路，改用 tunnel 模式：
> ```bash
> npx expo start --tunnel --clear
> ```

### 常見問題

| 問題 | 解法 |
|------|------|
| Port 8081 被佔用 | Windows: `netstat -ano \| findstr :8081` 找 PID 後 `Stop-Process -Id <PID> -Force` |
| 手機連不上（同 WiFi） | 確認手機與電腦在同一網路，或改用 `npx expo start --tunnel --clear` |
| `failed to start tunnel` | 先執行 `Get-Process ngrok -ErrorAction SilentlyContinue \| Stop-Process -Force`，再重跑 tunnel 指令 |
| 登入後白畫面 | 確認 `.env` 填寫正確 |
| 登入／API timeout | 確認網路正常；Supabase 專案是否 paused（免費方案閒置會自動暫停） |
| 離線時 App 閃退 | 目前尚未支援離線模式，需保持網路連線 |

## CI/CD

詳見 [CI-CD.md](./docs/CI-CD.md)。
