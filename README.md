# hk-transit-board-mvp（香港行程看板核心）

獨立開源嘅香港公共交通行程看板核心模組與最小可用介面（MVP）：支援起訖點別名與真實地點解耦、香港公開即時 ETA（九巴／城巴／港鐵／輕鐵）＋靜態班次（電車／渡輪擴充介面）分流、同站多路線候選切換，以及嚴格遵守 **「冇數據就誠實標示 unavailable，唔硬編假時間」** 原則。

> 資料來源：香港政府開放數據 ([data.gov.hk](https://data.gov.hk))，電車／渡輪為參考班次（渡輪現階段預留 `static_timetable` 擴充介面，尚未接入真實班次資料）。

## 目錄結構

```text
hk-transit-board-mvp/
├── src/
│   ├── types.ts                  # 行程／交通卡與班次膠囊共用型別
│   ├── App.tsx                   # 最小可用互動看板介面（Setup / Live）
│   ├── main.tsx                  # React 入口
│   ├── index.css                 # 看板基礎樣式
│   └── utils/
│       ├── tripBoard.ts          # 分段計算、車費未知保護、常用路線儲存
│       ├── hkLocations.ts        # 簡繁字對照、交通別名表、本地與聯網搜尋正規化
│       ├── hkTransitApi.ts       # API 分流、逾時容錯、九巴/城巴/港鐵/輕鐵 ETA、同站多路線掃描
│       ├── hkLrtTramData.ts      # 輕鐵／電車靜態站點資料與路徑搜尋
│       ├── hkOfflinePack.ts      # IndexedDB 離線站點包快取（hk_transit_offline_pack_db）
│       └── hkRouteMatcher.ts     # 區域與路線自動配對邏輯
├── tests/
│   ├── trip-board.test.ts        # 分段預設、車費未知保護、狀態切換測試
│   └── hk-location-search.test.ts # 地點搜尋正規化與排序測試
├── LICENSE                       # MIT License
└── package.json
```

## 快速開始

```bash
npm install
npm test          # 執行單元測試
npm run typecheck # TypeScript 型別檢查
npm run dev       # 啟動本機開發伺服器
npm run build     # 建置生產版本
```

無需任何 `.env` 或 API Key。

## 核心設計原則

### 1. 顯示別名與真實地點解耦

`title` 只作 UI 顯示用別名（例如「屋企」「公司」）；所有區域判斷、路線配對同 500m 搵站 **只讀 `actualLocation`／`verifiedLocation` 同座標**，避免因別名導致搵錯站。

### 2. 交通 API 分流

| 交通工具 | 資料來源類型 | 端點／模組 | `isLiveApi` | 失敗／無資料處理 |
| :--- | :--- | :--- | :---: | :--- |
| **九巴 KMB** | 公開即時 ETA | `https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/{stopId}` | `true` | 回傳 `{ ok: false, reason, slots: [] }` |
| **城巴 CTB** | 公開即時 ETA | `https://rt.data.gov.hk/v2/transport/citybus/eta/CTB/{stopId}/{route}` | `true` | 回傳 `{ ok: false, reason, slots: [] }` |
| **港鐵 MTR** | 公開即時 ETA | `https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line={line}&sta={sta}&lang=TC` | `true` | 回傳 `{ ok: false, reason, slots: [] }` |
| **輕鐵 LRT** | 公開即時 ETA | `https://rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule?station_id={stationId}&with_special=1` | `true` | 回傳 `{ ok: false, reason, slots: [] }` |
| **香港電車** | 靜態站點＋班距估算 | `HK_TRAM_STOPS` / `findTramPathBetween` | `false` | 唔標榜實時，僅供參考 |
| **渡輪** | 預留介面 | `ferry` 型別預留 | `false` | 誠實回傳 `unavailable` |

### 3. 「冇數據唔扮有」三層防線

1. **統一安全 Fetch (`fetchJsonWithTimeout`)**：逾時（預設 3 秒）、離線或空回應時回傳 `{ ok: false, reason }`，絕不硬編「約 5 分鐘」。
2. **尾班車與收車狀態區分**：通宵線（`N`/`NA`）於日間顯示「通宵線日間收車」，其餘空班次顯示「尾班已過」或「暫停服務」。
3. **車費未知保護 (`segmentFare`)**：未接車費表嘅公共交通分段回傳 `{ amount: null, estimated: false, known: false }`，避免顯示示意假價。

### 4. 同站多選擇與熱切換

- 以 500m 範圍掃描起點及目的地附近九巴站，標記直達路線（`isDirectMatch`）。
- 依「直達 → 非日間收車通宵線 → 仍有班次 → 距離 → 最快到站 → 路線號」排序。
- 點擊候選路線時原地更新目前分段，保留前後分段順序與進度。

## OpenStreetMap Nominatim 使用提醒

`hkLocations.ts` 嘅聯網地點搜尋使用 OpenStreetMap Nominatim，已內建 **900ms debounce + 7 日 localStorage 快取**。使用或二次開發時請遵守 [Nominatim Usage Policy](https://operations.osmfoundation.org/policies/nominatim/)。

## License

[MIT](./LICENSE) © 2026 pronugamer
