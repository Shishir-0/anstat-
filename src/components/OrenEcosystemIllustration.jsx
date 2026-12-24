import { useState } from "react";

const modules = [
  {
    id: "outreach-intelligence",
    num: "01",
    label: "Outreach Intelligence",
    subtitle: "B2B Market Research",
    summary: "ICP mapping, source-verified accounts & structured Lead Intelligence Reports.",
    x: 52,
    y: 44,
    cx: 248,
    cy: 96,
    path: "M 248 96 C 320 96, 355 170, 412 204",
    color: "#C76748",
    bg: "#FDF4F1",
  },
  {
    id: "precision-web-craft",
    num: "02",
    label: "Precision Web Craft",
    subtitle: "Frontend Engineering",
    summary: "Nine-phase design-led UI architecture, React/Next.js & WCAG 2.2 AA standards.",
    x: 622,
    y: 44,
    cx: 622,
    cy: 96,
    path: "M 622 96 C 550 96, 515 170, 468 204",
    color: "#2F6B94",
    bg: "#EFF6FB",
  },
  {
    id: "atelier",
    num: "03",
    label: "ATELIER",
    subtitle: "Graphic Design",
    summary: "Seven-gate visual communication, typography hierarchy & design QA.",
    x: 30,
    y: 266,
    cx: 226,
    cy: 312,
    path: "M 226 312 C 305 312, 348 260, 408 242",
    color: "#A8741E",
    bg: "#FCF8EC",
  },
  {
    id: "storyforge",
    num: "04",
    label: "STORYFORGE",
    subtitle: "Copy & Scripts",
    summary: "Ten narrative workflows for brand films, Reels, YouTube essays & ad copy.",
    x: 644,
    y: 266,
    cx: 644,
    cy: 312,
    path: "M 644 312 C 565 312, 522 260, 472 242",
    color: "#6B5494",
    bg: "#F5F2FA",
  },
  {
    id: "seo-intelligence",
    num: "05",
    label: "SEO Intelligence",
    subtitle: "Organic Search",
    summary: "Seven-stage technical & on-page SEO audits with prioritized execution roadmaps.",
    x: 336,
    y: 344,
    cx: 440,
    cy: 344,
    path: "M 440 344 L 440 278",
    color: "#16804A",
    bg: "#E8F3EB",
  },
];

export default function OrenEcosystemIllustration() {
  const [activeId, setActiveId] = useState("seo-intelligence");
  const activeModule = modules.find((m) => m.id === activeId) || modules[4];

  return (
    <figure className="rounded-3xl border border-[#E1E9E2] bg-white shadow-sm overflow-hidden">
      {/* Lightweight scoped SVG motion styles with reduced-motion fallback */}
      <style>{`
        @keyframes orenDashFlow {
          to { stroke-dashoffset: -28; }
        }
        @keyframes orenFloatSlow {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-4px); }
        }
        @keyframes orenCorePulse {
          0%, 100% { opacity: 0.35; transform: scale(1); }
          50% { opacity: 0.75; transform: scale(1.06); }
        }
        @keyframes orenOrbitSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .oren-flow-line {
          stroke-dasharray: 6 8;
          animation: orenDashFlow 1.6s linear infinite;
        }
        .oren-module-float-a {
          animation: orenFloatSlow 5.2s ease-in-out infinite;
        }
        .oren-module-float-b {
          animation: orenFloatSlow 6s ease-in-out 0.8s infinite;
        }
        .oren-core-pulse {
          transform-origin: 440px 220px;
          animation: orenCorePulse 3.2s ease-in-out infinite;
        }
        .oren-orbit-ring {
          transform-origin: 440px 220px;
          animation: orenOrbitSpin 28s linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .oren-flow-line,
          .oren-module-float-a,
          .oren-module-float-b,
          .oren-core-pulse,
          .oren-orbit-ring {
            animation: none !important;
          }
        }
      `}</style>

      {/* Top Architectural Canvas Header */}
      <div className="px-5 py-3.5 bg-[#F4F7F4]/80 border-b border-[#E1E9E2] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 font-bold text-[#18372A]">
          <span className="w-2 h-2 rounded-full bg-[#16804A]" aria-hidden="true" />
          <span>OREN Modular Skills Architecture</span>
        </div>
        <span className="text-[#68766E] font-medium">
          Select or hover a skill module to inspect connection
        </span>
      </div>

      {/* Responsive SVG Illustration (Fixed aspect ratio prevents CLS) */}
      <div className="bg-[#FAFAF7] p-3 sm:p-6">
        <svg
          viewBox="0 0 880 456"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Custom 2D animated diagram showing a central AI agent core connected to five specialized OREN skill modules: Outreach Intelligence, Precision Web Craft, ATELIER, STORYFORGE, and SEO Intelligence."
          className="w-full h-auto block select-none"
        >
          <defs>
            <pattern id="oren-draft-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" stroke="#18372A" strokeWidth="0.6" strokeOpacity="0.07" />
            </pattern>
            <radialGradient id="oren-core-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#16804A" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#16804A" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Architectural background frame */}
          <rect x="8" y="8" width="864" height="440" rx="18" fill="#FFFFFF" stroke="#E1E9E2" strokeWidth="1.5" />
          <rect x="18" y="18" width="844" height="420" rx="12" fill="url(#oren-draft-grid)" />

          {/* Corner drafting ticks */}
          <path d="M 24 38 V 24 H 38 M 842 24 H 856 V 38 M 24 418 V 432 H 38 M 842 432 H 856 V 418" stroke="#18372A" strokeWidth="1.4" strokeOpacity="0.35" strokeLinecap="round" />

          {/* Ambient glow behind Central Intelligence Core */}
          <circle cx="440" cy="220" r="118" fill="url(#oren-core-glow)" />

          {/* Animated Connection Paths from 5 Skill Modules to Core */}
          {modules.map((mod) => {
            const isActive = mod.id === activeModule.id;
            return (
              <g key={`conn-${mod.id}`}>
                {/* Base structural wire */}
                <path
                  d={mod.path}
                  stroke={isActive ? mod.color : "#C4DFC9"}
                  strokeWidth={isActive ? "2.6" : "1.6"}
                  strokeOpacity={isActive ? "0.45" : "0.75"}
                  strokeLinecap="round"
                />
                {/* Animated signal flow */}
                <path
                  d={mod.path}
                  stroke={isActive ? mod.color : "#16804A"}
                  strokeWidth={isActive ? "2.6" : "1.5"}
                  strokeOpacity={isActive ? "1" : "0.45"}
                  strokeLinecap="round"
                  className="oren-flow-line"
                />
                {/* Anchor dot on module edge */}
                <circle
                  cx={mod.cx}
                  cy={mod.cy}
                  r={isActive ? "4.5" : "3.5"}
                  fill="#FFFFFF"
                  stroke={isActive ? mod.color : "#16804A"}
                  strokeWidth="2"
                />
              </g>
            );
          })}

          {/* Central Intelligent Core */}
          <g aria-label="Central AI Agent Core">
            {/* Outer orbital ring */}
            <circle
              cx="440"
              cy="220"
              r="78"
              stroke="#C4DFC9"
              strokeWidth="1.4"
              strokeDasharray="6 6"
              className="oren-orbit-ring"
            />
            {/* Pulse halo */}
            <circle
              cx="440"
              cy="220"
              r="64"
              fill="#E8F3EB"
              stroke="#16804A"
              strokeWidth="1.2"
              strokeOpacity="0.4"
              className="oren-core-pulse"
            />
            {/* Main core body */}
            <circle cx="440" cy="220" r="54" fill="#18372A" stroke="#16804A" strokeWidth="2.5" />
            <circle cx="440" cy="220" r="44" fill="#18372A" stroke="#4ADE80" strokeWidth="1" strokeOpacity="0.35" />

            {/* Geometric Cognitive Emblem inside Core */}
            <polygon
              points="440,188 466,204 466,232 440,248 414,232 414,204"
              fill="#16804A"
              fillOpacity="0.32"
              stroke="#8FE3B0"
              strokeWidth="1.6"
            />
            <circle cx="440" cy="218" r="10" fill="#FFFFFF" />
            <circle cx="440" cy="218" r="4.5" fill="#16804A" />
            <line x1="440" y1="194" x2="440" y2="205" stroke="#8FE3B0" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="440" y1="231" x2="440" y2="242" stroke="#8FE3B0" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="418" y1="218" x2="427" y2="218" stroke="#8FE3B0" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="453" y1="218" x2="462" y2="218" stroke="#8FE3B0" strokeWidth="1.5" strokeLinecap="round" />

            {/* Core Pill Label */}
            <rect x="372" y="258" width="136" height="24" rx="12" fill="#FFFFFF" stroke="#18372A" strokeWidth="1.5" />
            <text
              x="440"
              y="273.5"
              textAnchor="middle"
              fontFamily="Outfit, sans-serif"
              fontSize="10.5"
              fontWeight="700"
              fill="#18372A"
              letterSpacing="0.06em"
            >
              AI AGENT CORE
            </text>
          </g>

          {/* 5 Interactive Skill Modules */}
          {modules.map((mod, idx) => {
            const isActive = mod.id === activeModule.id;
            const floatClass = idx % 2 === 0 ? "oren-module-float-a" : "oren-module-float-b";

            return (
              <g
                key={mod.id}
                transform={`translate(${mod.x}, ${mod.y})`}
                onMouseEnter={() => setActiveId(mod.id)}
                onClick={() => setActiveId(mod.id)}
                onFocus={() => setActiveId(mod.id)}
                tabIndex={0}
                role="button"
                aria-pressed={isActive}
                aria-label={`${mod.label}: ${mod.subtitle}`}
                style={{ cursor: "pointer", outline: "none" }}
              >
                <g className={floatClass}>
                  {/* Subtle card shadow offset */}
                  <rect
                    x="4"
                    y="4"
                    width="208"
                    height="94"
                    rx="14"
                    fill={isActive ? mod.bg : "#F4F7F4"}
                    stroke={isActive ? mod.color : "#E1E9E2"}
                    strokeWidth="1"
                  />
                  {/* Main module card */}
                  <rect
                    x="0"
                    y="0"
                    width="208"
                    height="94"
                    rx="14"
                    fill="#FFFFFF"
                    stroke={isActive ? mod.color : "#18372A"}
                    strokeWidth={isActive ? "2.2" : "1.4"}
                    strokeOpacity={isActive ? "1" : "0.28"}
                  />

                  {/* Top Accent & Number Badge */}
                  <rect x="12" y="12" width="34" height="18" rx="5" fill={mod.bg} stroke={mod.color} strokeWidth="1" />
                  <text
                    x="29"
                    y="24"
                    textAnchor="middle"
                    fontFamily="Inter, sans-serif"
                    fontSize="9.5"
                    fontWeight="700"
                    fill={mod.color}
                  >
                    {mod.num}
                  </text>

                  {/* SKILL.md Tag */}
                  <rect x="138" y="12" width="58" height="18" rx="5" fill="#F4F7F4" stroke="#E1E9E2" strokeWidth="1" />
                  <text
                    x="167"
                    y="24"
                    textAnchor="middle"
                    fontFamily="Inter, sans-serif"
                    fontSize="8.5"
                    fontWeight="600"
                    fill="#435149"
                  >
                    SKILL.md
                  </text>

                  {/* Micro-diagram icon per module */}
                  {mod.id === "outreach-intelligence" && (
                    <g transform="translate(14, 42)">
                      <circle cx="8" cy="14" r="5" fill={mod.bg} stroke={mod.color} strokeWidth="1.5" />
                      <circle cx="24" cy="8" r="4" fill="#E8F3EB" stroke="#16804A" strokeWidth="1.4" />
                      <circle cx="24" cy="22" r="4" fill="#E8F3EB" stroke="#16804A" strokeWidth="1.4" />
                      <line x1="13" y1="12" x2="20" y2="9" stroke="#18372A" strokeWidth="1.2" />
                      <line x1="13" y1="16" x2="20" y2="21" stroke="#18372A" strokeWidth="1.2" />
                    </g>
                  )}
                  {mod.id === "precision-web-craft" && (
                    <g transform="translate(14, 42)">
                      <rect x="0" y="2" width="30" height="24" rx="4" fill={mod.bg} stroke={mod.color} strokeWidth="1.4" />
                      <line x1="0" y1="9" x2="30" y2="9" stroke={mod.color} strokeWidth="1.2" />
                      <rect x="4" y="13" width="9" height="9" rx="1.5" fill="#FFFFFF" stroke={mod.color} strokeWidth="1.1" />
                      <line x1="16" y1="15" x2="26" y2="15" stroke="#18372A" strokeWidth="1.3" strokeLinecap="round" />
                      <line x1="16" y1="20" x2="24" y2="20" stroke="#18372A" strokeWidth="1.3" strokeLinecap="round" />
                    </g>
                  )}
                  {mod.id === "atelier" && (
                    <g transform="translate(14, 42)">
                      <rect x="2" y="2" width="16" height="24" rx="3" fill={mod.bg} stroke={mod.color} strokeWidth="1.4" />
                      <circle cx="22" cy="18" r="7" fill="#FFFFFF" stroke={mod.color} strokeWidth="1.4" />
                      <line x1="6" y1="9" x2="14" y2="9" stroke="#18372A" strokeWidth="1.3" strokeLinecap="round" />
                      <line x1="6" y1="14" x2="12" y2="14" stroke="#18372A" strokeWidth="1.3" strokeLinecap="round" />
                    </g>
                  )}
                  {mod.id === "storyforge" && (
                    <g transform="translate(14, 42)">
                      <rect x="0" y="4" width="28" height="20" rx="3" fill={mod.bg} stroke={mod.color} strokeWidth="1.4" />
                      <polygon points="11,9 20,14 11,19" fill={mod.color} />
                    </g>
                  )}
                  {mod.id === "seo-intelligence" && (
                    <g transform="translate(14, 42)">
                      <circle cx="12" cy="12" r="8" fill={mod.bg} stroke={mod.color} strokeWidth="1.5" />
                      <line x1="18" y1="18" x2="26" y2="26" stroke={mod.color} strokeWidth="2.2" strokeLinecap="round" />
                      <path d="M 8 13 L 11 10 L 14 12 L 17 8" stroke="#18372A" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                    </g>
                  )}

                  {/* Module Title & Category */}
                  <text
                    x="52"
                    y="54"
                    fontFamily="Outfit, sans-serif"
                    fontSize="13"
                    fontWeight="700"
                    fill="#18372A"
                  >
                    {mod.label}
                  </text>
                  <text
                    x="52"
                    y="71"
                    fontFamily="Inter, sans-serif"
                    fontSize="10.5"
                    fontWeight="500"
                    fill="#68766E"
                  >
                    {mod.subtitle}
                  </text>
                </g>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive Status Bar Caption */}
      <figcaption className="px-5 py-4 bg-[#F4F7F4] border-t border-[#E1E9E2] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm">
        <div className="flex items-center gap-2.5">
          <span
            className="px-2.5 py-0.5 rounded-md font-bold text-xs"
            style={{ backgroundColor: activeModule.bg, color: activeModule.color }}
          >
            {activeModule.num} · {activeModule.label}
          </span>
          <span className="text-[#435149]">{activeModule.summary}</span>
        </div>
        <span className="text-[11px] font-semibold text-[#68766E] whitespace-nowrap">
          05 Live Skill Packages · ZIP Ready
        </span>
      </figcaption>
    </figure>
  );
}
