/**
 * Low Poly 紙雕與立體模型資料目錄（models-data.js）
 * 未來新增 Low Poly PDF 或互動工坊時，直接於 LOWPOLY_MODELS 陣列新增一筆物件即可。
 */
window.LOWPOLY_MODELS = [
  {
    id: "shelf-cat",
    type: "pdf",
    category: "animal",
    categoryLabel: "書架擺飾 · A4 展開圖 PDF",
    badge: "A4 1:1 PDF",
    title: "3D Low-Poly 垂腳趴架貓咪紙模型",
    subtitle: "3D Low-Poly Shelf Cat Papercraft",
    description:
      "可優雅垂掛於書架或桌緣的立體低多邊形貓咪紙雕，全展開圖已自動鏡像處理，採「無痕內摺」設計，組裝完成後外表完全不露黑線與編號。",
    dimensions: "37.7 × 17.1 × 28.1 cm",
    templatePages: 8,
    totalPages: 9,
    partsCount: 24,
    partGroupsLabel: "24 個零件（A–K）",
    triangles: 372,
    edgePairs: 210,
    difficulty: "中階",
    themeColor: "#2e6b57",
    paperSpec: "200–250 gsm 丹迪紙、星幻紙、美術卡紙（建議薄荷綠或米白色）",
    pdfPath: "./pdfs/lowpoly_cat_papercraft.pdf",
    pdfFileName: "lowpoly_cat_papercraft.pdf",
    views: [
      { label: "成品視角", src: "./assets/previews/cat-hero.jpg", alt: "垂腳趴架貓咪紙模型薄荷綠成品參考視角" },
      { label: "分區色塊", src: "./assets/previews/cat-zones.jpg", alt: "垂腳趴架貓咪紙模型前 3/4 分區色塊對照" },
      { label: "背面結構", src: "./assets/previews/cat-alt.jpg", alt: "垂腳趴架貓咪紙模型背面結構參考視角" }
    ],
    tags: ["垂腳掛架", "無痕內摺", "8 頁 A4 模板", "372 三角面"],
    keywords: "貓 貓咪 cat shelf cat 書架 垂腳 趴架 動物 擺飾 紙模型 紙雕 展開圖 PDF 無痕內摺",
    assemblyOrder:
      "頭部 (A) + 耳朵 (B, C) → 前掌與垂掛前腳 (D, E) → 前中後軀幹 (F, G, H) 與後腳 (I, J) → 最後接上捲曲尾巴 (K)。",
    proTip:
      "書架配重技巧：封閉腹部最後一片前，於身體內側（靠近書架內部）黏入幾枚硬幣或黏土配重，就能穩穩垂腳掛在架邊不滑落！",
    foldLineNote: "綠色虛線為凸摺（向列印面內摺），紅色點劃線為凹摺（向無印面外摺），灰底梯形為黏貼邊。",
    parts: [
      { code: "A", name: "頭部", en: "Head", pieces: "A1 (P6), A2 (P9)", color: "#4aa68a" },
      { code: "B", name: "左耳", en: "Left Ear", pieces: "B1 (P7)", color: "#2d6d58" },
      { code: "C", name: "右耳", en: "Right Ear", pieces: "C1 (P7)", color: "#3d856d" },
      { code: "D", name: "收折右前掌", en: "Front-R Paw", pieces: "D1 (P8)", color: "#5f89a8" },
      { code: "E", name: "垂掛左前腳", en: "Hanging Leg", pieces: "E1–E4 (P5, P7, P8)", color: "#4d7c9c" },
      { code: "F", name: "前胸與肩部", en: "Shoulders", pieces: "F1 (P3), F2 (P4)", color: "#80c2a8" },
      { code: "G", name: "中段軀幹", en: "Mid Torso", pieces: "G1 (P3), G2 (P5)", color: "#a1d4bf" },
      { code: "H", name: "後背與臀部", en: "Haunches", pieces: "H1 (P2), H2 (P4)", color: "#68b094" },
      { code: "I", name: "彎折左後腳", en: "Back-L Leg", pieces: "I1 (P7)", color: "#5e7fa0" },
      { code: "J", name: "收折右後腳", en: "Back-R Leg", pieces: "J1 (P8)", color: "#4e6d8c" },
      { code: "K", name: "捲曲尾巴", en: "Curled Tail", pieces: "K1–K7 (P2, P4, P5, P6, P9)", color: "#3a8499" }
    ],
    sheets: [
      { page: 1, title: "封面與組裝說明書", parts: "成品視角・零件表・線條圖例・50 mm 校正尺", src: "./assets/previews/cat-page-1.jpg" },
      { page: 2, title: "SHEET 1 / 8", parts: "[H1] 後背與臀部、[K7] 捲曲尾巴", src: "./assets/previews/cat-page-2.jpg" },
      { page: 3, title: "SHEET 2 / 8", parts: "[F1] 前胸與肩部、[G1] 中段軀幹", src: "./assets/previews/cat-page-3.jpg" },
      { page: 4, title: "SHEET 3 / 8", parts: "[H2] 後背與臀部、[K3] 捲曲尾巴、[F2] 前胸與肩部", src: "./assets/previews/cat-page-4.jpg" },
      { page: 5, title: "SHEET 4 / 8", parts: "[E1] 垂掛左前腳、[K2] 捲曲尾巴、[G2] 中段軀幹、[E3] 垂掛左前腳", src: "./assets/previews/cat-page-5.jpg" },
      { page: 6, title: "SHEET 5 / 8", parts: "[A1] 頭部、[K1] 捲曲尾巴", src: "./assets/previews/cat-page-6.jpg" },
      { page: 7, title: "SHEET 6 / 8", parts: "[I1] 彎折左後腳、[E2] 垂掛左前腳、[C1] 右耳、[B1] 左耳", src: "./assets/previews/cat-page-7.jpg" },
      { page: 8, title: "SHEET 7 / 8", parts: "[D1] 收折右前掌、[J1] 收折右後腳、[E4] 垂掛左前腳", src: "./assets/previews/cat-page-8.jpg" },
      { page: 9, title: "SHEET 8 / 8", parts: "[K4] 捲曲尾巴、[K6] 捲曲尾巴、[A2] 頭部、[K5] 捲曲尾巴", src: "./assets/previews/cat-page-9.jpg" }
    ]
  },
  {
    id: "standing-meerkat",
    type: "pdf",
    category: "animal",
    categoryLabel: "自立擺飾 · A4 展開圖 PDF",
    badge: "A4 1:1 PDF",
    title: "3D Low-Poly 站立狐獴哨兵紙雕模型",
    subtitle: "3D Low-Poly Standing Meerkat Papercraft",
    description:
      "經典哨兵站姿的立體低多邊形狐獴紙雕，高度達 35.1 公分。雙腳掌與尾巴中段齊平於地面，重心精準落於中央形成三點穩固自立結構。",
    dimensions: "10.8 × 31.0 × 35.1 cm",
    templatePages: 7,
    totalPages: 8,
    partsCount: 27,
    partGroupsLabel: "27 個零件（A–L）",
    triangles: 380,
    edgePairs: 217,
    difficulty: "中階",
    themeColor: "#8b5a34",
    paperSpec: "200–250 gsm 丹迪紙、牛皮卡紙、星幻紙或象牙卡紙（建議卡其／奶茶色）",
    pdfPath: "./pdfs/lowpoly_meerkat_papercraft.pdf",
    pdfFileName: "lowpoly_meerkat_papercraft.pdf",
    views: [
      { label: "哨兵站姿", src: "./assets/previews/meerkat-hero.jpg", alt: "站立狐獴哨兵紙雕模型卡其沙漠色成品參考視角" },
      { label: "正面色塊", src: "./assets/previews/meerkat-zones.jpg", alt: "站立狐獴哨兵紙雕模型正面分區色塊對照" },
      { label: "側面支撐", src: "./assets/previews/meerkat-alt.jpg", alt: "站立狐獴哨兵紙雕模型側面姿態與三點尾巴支撐" }
    ],
    tags: ["三點自立", "高 35.1 cm", "7 頁 A4 模板", "380 三角面"],
    keywords: "狐獴 meerkat 哨兵 站立 自立 動物 擺飾 紙模型 紙雕 展開圖 PDF 無痕內摺 沙漠 卡其",
    assemblyOrder:
      "由上往下組裝：頭部 (A) + 尖嘴 (B) + 耳朵 (C, D) → 胸口與小手臂 (E, F, G) → 圓肚與臀部 (H, I) → 最後收尾雙腳 (J, K) 與支撐尾巴 (L)。",
    proTip:
      "三點自立與點睛技巧：腳底內側可放兩枚硬幣提升防風穩定度；完成後亦可用深棕色簽字筆或色紙補點黑眼圈、鼻頭與尾尖，神韻更加生動！",
    foldLineNote: "棕色虛線為凸摺（向列印面內摺），紅色點劃線為凹摺（向無印面外摺），淺棕梯形為黏貼邊。",
    parts: [
      { code: "A", name: "頭部", en: "Head", pieces: "A1–A3 (P2, P6, P7)", color: "#b68e67" },
      { code: "B", name: "尖嘴", en: "Snout", pieces: "B1 (P8), B2 (P6)", color: "#d4b694" },
      { code: "C", name: "左耳", en: "Left Ear", pieces: "C1 (P2)", color: "#6d482b" },
      { code: "D", name: "右耳", en: "Right Ear", pieces: "D1 (P2)", color: "#5e3d23" },
      { code: "E", name: "頸部與胸口", en: "Chest", pieces: "E1 (P4)", color: "#c8a982" },
      { code: "F", name: "左手臂", en: "Left Arm", pieces: "F1 (P3), F2 (P6)", color: "#9c6d45" },
      { code: "G", name: "右手臂", en: "Right Arm", pieces: "G1 (P5), G2 (P5)", color: "#8c603b" },
      { code: "H", name: "圓肚軀幹", en: "Belly", pieces: "H1–H3 (P2, P4, P7)", color: "#bfa382" },
      { code: "I", name: "臀部骨盆", en: "Hips", pieces: "I1 (P2), I2 (P7)", color: "#8e6645" },
      { code: "J", name: "左後腳", en: "Left Foot", pieces: "J1–J3 (P5, P6, P7)", color: "#785335" },
      { code: "K", name: "右後腳", en: "Right Foot", pieces: "K1–K3 (P3, P5, P6)", color: "#68472c" },
      { code: "L", name: "支撐尾巴", en: "Tripod Tail", pieces: "L1–L4 (P3, P4, P6)", color: "#543720" }
    ],
    sheets: [
      { page: 1, title: "封面與組裝說明書", parts: "成品視角・零件表・線條圖例・50 mm 校正尺", src: "./assets/previews/meerkat-page-1.jpg" },
      { page: 2, title: "SHEET 1 / 7", parts: "[H1] 圓肚軀幹、[I1] 臀部骨盆、[C1] 左耳、[D1] 右耳、[A3] 頭部", src: "./assets/previews/meerkat-page-2.jpg" },
      { page: 3, title: "SHEET 2 / 7", parts: "[L1] 支撐尾巴、[F1] 左手臂、[L4] 支撐尾巴、[K3] 右後腳", src: "./assets/previews/meerkat-page-3.jpg" },
      { page: 4, title: "SHEET 3 / 7", parts: "[E1] 頸部與胸口、[H2] 圓肚軀幹、[L3] 支撐尾巴", src: "./assets/previews/meerkat-page-4.jpg" },
      { page: 5, title: "SHEET 4 / 7", parts: "[K1] 右後腳、[J1] 左後腳、[G1] 右手臂、[G2] 右手臂", src: "./assets/previews/meerkat-page-5.jpg" },
      { page: 6, title: "SHEET 5 / 7", parts: "[L2] 支撐尾巴、[K2] 右後腳、[A2] 頭部、[F2] 左手臂、[B2] 尖嘴、[J3] 左後腳", src: "./assets/previews/meerkat-page-6.jpg" },
      { page: 7, title: "SHEET 6 / 7", parts: "[A1] 頭部、[J2] 左後腳、[I2] 臀部骨盆、[H3] 圓肚軀幹", src: "./assets/previews/meerkat-page-7.jpg" },
      { page: 8, title: "SHEET 7 / 7", parts: "[B1] 尖嘴", src: "./assets/previews/meerkat-page-8.jpg" }
    ]
  },
  {
    id: "wolf-mask",
    type: "studio",
    category: "wearable",
    categoryLabel: "互動 3D 工坊 · 穿戴面具",
    badge: "互動 3D 工坊",
    title: "Low Poly 狼頭面具紙雕工坊",
    subtitle: "Interactive 3D Wolf Mask Studio (Full & Half Face)",
    description:
      "內建全臉與半臉兩款 Low Poly 幾何狼頭面具，支援即時 3D 旋轉與爆炸拆解、頭圍 85%–115% 縮放、5 種狼毛配色切換、自動編號正反無痕展開圖、一鍵 A4 1:1 列印與 SVG 匯出。",
    dimensions: "頭圍 85%–115% 自由縮放",
    templatePages: 5,
    totalPages: 5,
    partsCount: null,
    partGroupsLabel: "全臉 5 頁 / 半臉 4 頁 A4",
    triangles: null,
    edgePairs: null,
    difficulty: "入門～中階",
    themeColor: "#1d5441",
    paperSpec: "200–250 gsm 丹迪紙或美術卡紙（支援 5 種狼毛配色）",
    studioPath: "./wolf-mask/",
    tags: ["全臉＋半臉雙款", "3D 爆炸拆解", "頭圍縮放", "A4 列印 / SVG"],
    keywords: "狼 狼頭 面具 wolf mask 全臉 半臉 3D 互動 爆炸拆解 縮放 SVG 列印 穿戴 紙雕 工坊",
    features: [
      "一鍵切換全臉狼頭面具與半臉舞會面具雙款式",
      "即時互動 3D 旋轉檢視與零件爆炸拆解動畫",
      "支援頭圍 85%–115% 實寸縮放與 5 種狼毛配色預覽",
      "山線、谷線、黏貼邊自動配對編號與無痕鏡像內摺模式",
      "內建 A4 1:1 實寸列印排版與雷切／割字機 SVG 向量匯出"
    ],
    proTip:
      "建議在工坊開啟「無痕鏡像內摺」模式後印於卡紙背面，即可隱藏所有折線與編號；亦可直接匯出 SVG 供割字機或雷射切割機加工壓線。"
  }
];
