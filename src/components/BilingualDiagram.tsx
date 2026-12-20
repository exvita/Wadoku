interface BilingualDiagramProps {
  kind: 'logistics' | 'heritage';
}

export function BilingualDiagram({ kind }: BilingualDiagramProps) {
  if (kind === 'logistics') {
    return (
      <figure className="my-2 rounded-lg border border-[var(--line)] bg-white p-3 text-[#0f172a] print-avoid-break">
        <svg viewBox="0 0 720 148" className="w-full h-auto" role="img" aria-label="配送中心9步流水线与RFID原理图">
          <defs>
            <marker
              id="wadoku-arrow-blue"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M0 1L10 5L0 9z" fill="#1e3a8a" />
            </marker>
          </defs>
          <g fontSize="10.5" textAnchor="middle" fill="#1c1917" fontFamily="Noto Sans JP, Noto Sans SC, sans-serif">
            <rect x="8" y="10" width="120" height="58" rx="6" fill="#eef2ff" stroke="#c7d2fe" />
            <text x="68" y="30" fontWeight="700">①② 荷下ろし・入庫</text>
            <text x="68" y="48" fill="#57534e" fontSize="9.5">卸货 → 叉车上架</text>
            <line x1="128" y1="39" x2="150" y2="39" stroke="#1e3a8a" strokeWidth="1.6" markerEnd="url(#wadoku-arrow-blue)" />

            <rect x="154" y="10" width="122" height="58" rx="6" fill="#eef2ff" stroke="#c7d2fe" />
            <text x="215" y="30" fontWeight="700">③④ ピッキング</text>
            <text x="215" y="48" fill="#57534e" fontSize="9.5">升降台拣货 / AGV</text>
            <line x1="276" y1="39" x2="298" y2="39" stroke="#1e3a8a" strokeWidth="1.6" markerEnd="url(#wadoku-arrow-blue)" />

            <rect x="302" y="10" width="122" height="58" rx="6" fill="#ecfdf5" stroke="#a7f3d0" />
            <text x="363" y="30" fontWeight="700">⑤⑥ コンベヤー・梱包</text>
            <text x="363" y="48" fill="#57534e" fontSize="9.5">传送带 → 打包</text>
            <line x1="424" y1="39" x2="446" y2="39" stroke="#1e3a8a" strokeWidth="1.6" markerEnd="url(#wadoku-arrow-blue)" />

            <rect x="450" y="10" width="122" height="58" rx="6" fill="#fffbeb" stroke="#fde68a" />
            <text x="511" y="30" fontWeight="700">⑦⑧ 計量・RFID読取</text>
            <text x="511" y="48" fill="#57534e" fontSize="9.5">称重分类・扫码</text>
            <line x1="572" y1="39" x2="594" y2="39" stroke="#1e3a8a" strokeWidth="1.6" markerEnd="url(#wadoku-arrow-blue)" />

            <rect x="598" y="10" width="114" height="58" rx="6" fill="#fff1f2" stroke="#fecdd3" />
            <text x="655" y="30" fontWeight="700">⑨ 積込・出荷</text>
            <text x="655" y="48" fill="#57534e" fontSize="9.5">装车发往各地</text>
          </g>
          <rect x="8" y="84" width="704" height="48" rx="6" fill="#f7f5f0" stroke="#e5e0d8" />
          <text x="24" y="103" fontSize="10.5" fontWeight="700" fill="#1e3a8a" fontFamily="Noto Sans JP, Noto Sans SC, sans-serif">
            RFID（無線周波数識別）：
          </text>
          <text x="24" y="121" fontSize="10" fill="#44403c" fontFamily="Noto Sans JP, Noto Sans SC, sans-serif">
            読み取り機から電波送信 → 商品の RFID タグが識別コードを返信 → データベースに自動登録
          </text>
        </svg>
        <figcaption className="mt-2 text-center text-xs text-[#57534e]">
          双语示意图：配送中心 9 步流水线与 RFID 自动识别原理
        </figcaption>
      </figure>
    );
  }

  return (
    <figure className="my-2 rounded-lg border border-[var(--line)] bg-white p-3 text-[#0f172a] print-avoid-break">
      <svg viewBox="0 0 700 82" className="w-full h-auto" role="img" aria-label="世界遗产登录流程图">
        <defs>
          <marker
            id="wadoku-arrow-green"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M0 1L10 5L0 9z" fill="#0f6b4b" />
          </marker>
        </defs>
        <g fontSize="10.5" textAnchor="middle" fill="#1c1917" fontFamily="Noto Sans JP, Noto Sans SC, sans-serif">
          <rect x="6" y="12" width="130" height="58" rx="6" fill="#ecfdf5" stroke="#a7f3d0" />
          <text x="71" y="34" fontWeight="700">① 各国が推薦</text>
          <text x="71" y="52" fill="#57534e" fontSize="9.5">各国推荐申报</text>
          <line x1="136" y1="41" x2="160" y2="41" stroke="#0f6b4b" strokeWidth="1.6" markerEnd="url(#wadoku-arrow-green)" />

          <rect x="164" y="12" width="176" height="58" rx="6" fill="#ecfdf5" stroke="#a7f3d0" />
          <text x="252" y="32" fontWeight="700">② 専門機関が調査</text>
          <text x="252" y="51" fontSize="9" fill="#57534e">文化: ICOMOS / 自然: IUCN</text>
          <line x1="340" y1="41" x2="364" y2="41" stroke="#0f6b4b" strokeWidth="1.6" markerEnd="url(#wadoku-arrow-green)" />

          <rect x="368" y="12" width="160" height="58" rx="6" fill="#ecfdf5" stroke="#a7f3d0" />
          <text x="448" y="34" fontWeight="700">③ 調査にもとづき勧告</text>
          <text x="448" y="52" fill="#57534e" fontSize="9.5">提出登录建议</text>
          <line x1="528" y1="41" x2="552" y2="41" stroke="#0f6b4b" strokeWidth="1.6" markerEnd="url(#wadoku-arrow-green)" />

          <rect x="556" y="12" width="138" height="58" rx="6" fill="#d1fae5" stroke="#6ee7b7" />
          <text x="625" y="34" fontWeight="700">④ 委員会で審議決定</text>
          <text x="625" y="52" fill="#065f46" fontSize="9.5">世界遗产委员会决定</text>
        </g>
      </svg>
      <figcaption className="mt-2 text-center text-xs text-[#57534e]">
        双语示意图：世界遺産登録への流れ（截至 2025 年 8 月全球共 1,248 处）
      </figcaption>
    </figure>
  );
}
