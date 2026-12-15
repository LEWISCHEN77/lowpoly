# Low Poly 紙雕與立體模型資料彙整工坊

- **線上彙整頁面**：https://lewischen77.github.io/lowpoly/
- **教材總入口網站**：https://lewischen77.github.io/

本儲存庫集中存放所有 Low Poly（低多邊形）紙雕展開圖 PDF、互動 3D 紙雕工坊與相關素材，並透過 `index.html` 提供一站式檢視、零件頁碼勾選、逐頁預覽與下載。

## 目前收錄作品

| 作品 | 類型 | 規格摘要 | 路徑 |
| --- | --- | --- | --- |
| 3D Low-Poly 垂腳趴架貓咪紙模型 | 1:1 A4 展開圖 PDF | 8 頁模板（共 9 頁）、24 零件（A–K）、372 三角面、37.7 × 17.1 × 28.1 cm | `pdfs/lowpoly_cat_papercraft.pdf` |
| 3D Low-Poly 站立狐獴哨兵紙雕模型 | 1:1 A4 展開圖 PDF | 7 頁模板（共 8 頁）、27 零件（A–L）、380 三角面、三點自立高 35.1 cm | `pdfs/lowpoly_meerkat_papercraft.pdf` |
| Low Poly 狼頭面具紙雕工坊 | 互動 3D 網頁工坊 | 全臉／半臉雙款式、3D 爆炸拆解、頭圍 85%–115% 縮放、A4 1:1 列印與 SVG 匯出 | `wolf-mask/` |

## 目錄結構

```text
lowpoly/
├── index.html                          # Low Poly 紙雕模型彙整主頁
├── models-data.js                      # 模型目錄資料（擴充新作品請編輯此檔）
├── pdfs/
│   ├── lowpoly_cat_papercraft.pdf      # 垂腳趴架貓咪展開圖 PDF
│   └── lowpoly_meerkat_papercraft.pdf  # 站立狐獴哨兵展開圖 PDF
├── assets/previews/                    # 各模型 3D 成品圖與逐頁展開圖縮圖
└── wolf-mask/                          # Low Poly 狼頭面具互動 3D 工坊
```

## 日後如何新增 Low Poly 模型

1. 將新展開圖 PDF 放入 `pdfs/`（或互動網頁放入獨立子資料夾）。
2. 若為 PDF，可將成品示意圖與各頁縮圖放入 `assets/previews/`。
3. 在 `models-data.js` 的 `LOWPOLY_MODELS` 陣列中新增一筆作品物件，彙整頁面即會自動呈現卡片、搜尋關鍵字與詳情視窗。
