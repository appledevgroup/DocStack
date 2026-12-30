/** Decorative stack of document sheets for the dashboard hero. */
export default function DocumentStack() {
  return (
    <div
      aria-hidden="true"
      className="doc-stack flex h-64 w-72 items-center justify-center select-none"
    >
      <svg
        aria-hidden="true"
        className="h-48 w-52 overflow-visible"
        viewBox="0 0 220 200"
        fill="none"
      >
        <defs>
          <linearGradient id="doc-stack-front" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#F0E9FF" stopOpacity="0.98" />
          </linearGradient>
          <linearGradient id="doc-stack-back" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F0E9FF" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#D3C0F9" stopOpacity="0.72" />
          </linearGradient>
        </defs>
        <g className="doc-stack-sheet doc-stack-sheet-3">
          <path
            d="M62 18 H162 L186 42 V156 C186 162.6 180.6 168 174 168 H62 C55.4 168 50 162.6 50 156 V30 C50 23.4 55.4 18 62 18 Z"
            fill="url(#doc-stack-back)"
            stroke="#6941A5"
            strokeOpacity="0.32"
            strokeWidth="1.5"
          />
        </g>
        <g className="doc-stack-sheet doc-stack-sheet-2">
          <path
            d="M44 28 H144 L168 52 V166 C168 172.6 162.6 178 156 178 H44 C37.4 178 32 172.6 32 166 V40 C32 33.4 37.4 28 44 28 Z"
            fill="url(#doc-stack-back)"
            stroke="#6941A5"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
        </g>
        <g className="doc-stack-sheet doc-stack-sheet-1">
          <path
            d="M26 38 H126 L150 62 V176 C150 182.6 144.6 188 138 188 H26 C19.4 188 14 182.6 14 176 V50 C14 43.4 19.4 38 26 38 Z"
            fill="url(#doc-stack-front)"
            stroke="#6941A5"
            strokeOpacity="0.72"
            strokeWidth="1.75"
          />
          <path
            d="M126 38 V56 C126 59.3 128.7 62 132 62 H150"
            fill="#F0E9FF"
            fillOpacity="0.9"
            stroke="#6941A5"
            strokeOpacity="0.55"
            strokeWidth="1.25"
          />
          <rect
            x="30"
            y="72"
            width="54"
            height="7"
            rx="3.5"
            fill="#6941A5"
            fillOpacity="0.75"
          />
          <rect
            x="30"
            y="94"
            width="96"
            height="5"
            rx="2.5"
            fill="#6941A5"
            fillOpacity="0.25"
          />
          <rect
            x="30"
            y="109"
            width="84"
            height="5"
            rx="2.5"
            fill="#6941A5"
            fillOpacity="0.2"
          />
          <rect
            x="30"
            y="124"
            width="96"
            height="5"
            rx="2.5"
            fill="#6941A5"
            fillOpacity="0.2"
          />
          <rect
            x="30"
            y="139"
            width="68"
            height="5"
            rx="2.5"
            fill="#6941A5"
            fillOpacity="0.18"
          />
        </g>
      </svg>
    </div>
  );
}
