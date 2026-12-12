# 日文學習小站

給中文使用者的日文入門學習網頁，使用 React + Vite + Tailwind CSS + [shadcn/ui](https://ui.shadcn.com) 元件。

## 功能
- **今日學習**（每天約 10 分鐘）：先複習到期的單字（間隔重複），再學 6 個新單字（附例句、發音、漢字讀音），最後小測驗；有連續天數、月曆與統計
- **五十音表**：平假名／片假名、清音／濁音／拗音，點擊可聽發音
- **假名測驗**：選擇題或輸入羅馬拼音，答錯的字會更常出現，並列出「需要加強」
- **單字卡**：80+ 個基礎單字，可翻面、發音、標記「記住了」、洗牌、中→日反向
- **單字測驗**：日→中、中→日四選一
- **常用句子**：自我介紹、購物、餐廳、問路、溝通，可遮住中文自我測試

發音使用瀏覽器內建語音（建議 Chrome / Edge / Safari）。學習進度存在瀏覽器 localStorage。支援深色模式。

## 網址
https://jinchen0316.github.io/japanese/

每次推送到 `main`（或目前的開發分支）都會由 GitHub Actions 自動建置並部署到 GitHub Pages（設定在 `.github/workflows/deploy.yml`）。
第一次使用前，要到 repo 的 **Settings → Pages → Build and deployment → Source** 選 **GitHub Actions**。

## 開發
```bash
npm install
npm run dev      # 開發伺服器
npm run build    # 輸出到 dist/，可直接部署到任何靜態網站空間
```

## 專案結構
```
src/
  components/ui/      shadcn/ui 元件（button, card, tabs, select, switch, toggle-group, progress, badge, input, label）
  components/controls.tsx  共用控制項（分類選單、選項切換、開關、答案按鈕）
  features/           各分頁：KanaChart, KanaQuiz, Flashcards, VocabQuiz, Phrases
  lib/learn.ts        儲存、發音、洗牌等工具
  data.ts             五十音、單字、句子資料
```

要新增 shadcn 元件可用 `npx shadcn@latest add <元件名稱>`（設定在 `components.json`）。

## 每日單字庫
每日學習的單字在 `src/daily/deck.json`，目前收錄 JLPT N5（676 字）＋ N4（770 字），共 1,446 字。一行一個字，依學習順序排列（先 N5 再 N4）：
```json
{"id": "n4-771", "w": "電車", "r": "でんしゃ", "m": "電車", "pos": "名詞", "ex": "電車[でんしゃ]で行[い]きます。", "exm": "搭電車去。", "lv": "N4"}
```
- `id` 不可重複、不可更改（學習紀錄靠它對應）
- `ex` 例句裡每個漢字後面都要用 `[讀音]` 標注
- 新字加在檔案最後即可，網頁會依順序每天出新字
- 同一個字（單字＋讀音相同）不要重複收錄；歌曲單字如果單字庫已有，會自動共用同一張卡

複習排程是簡化版 SM-2（`src/daily/srs.ts`）。網址加上 `#today` 會直接打開今日學習。

## 新增內容
單字與句子都在 `src/data.ts`，照格式新增即可：
```ts
{ jp: "電車", kana: "でんしゃ", zh: "電車", cat: "交通" },
```
