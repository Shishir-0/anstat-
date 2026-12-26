import { useState, useCallback } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Breadcrumbs from "../components/Breadcrumbs";
import ScoopRacerCanvas from "../components/scoopRacer/ScoopRacerCanvas";
import LeaderboardSection from "../components/scoopRacer/LeaderboardSection";
import { trackScoopRacerEvent } from "../utils/analytics";
import { resolveCampaignDeadlineInfo } from "../utils/scoopRacerCampaign";

export default function ScoopRacer() {
  const [leaderboardRefresh, setLeaderboardRefresh] = useState(0);
  const [campaignMeta, setCampaignMeta] = useState(null);
  const deadlineInfo = resolveCampaignDeadlineInfo(campaignMeta);

  const handleCampaignLoaded = useCallback((nextCampaign) => {
    if (nextCampaign) setCampaignMeta(nextCampaign);
  }, []);

  const scrollToSection = (id, eventName) => {
    trackScoopRacerEvent(eventName);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div className="bg-white min-h-screen text-[#435149]">
      <Helmet>
        <title>SCOOP RACER | ANSTAT × SCOOPFUL 3D Arcade &amp; Live Leaderboard</title>
        <meta
          name="description"
          content="Play Scoop Racer, the 3D endless arcade game by ANSTAT and Scoopful. Race across 3 lanes for 60 seconds, collect ice cream scoops, climb the verified leaderboard, and win free Scoopful ice cream in Bengaluru."
        />
        <meta
          name="keywords"
          content="Scoop Racer, ANSTAT Scoopful game, 3D browser arcade game, win free ice cream Bengaluru, Scoopful competition, ANSTAT interactive engineering"
        />
        <link rel="canonical" href="https://anstat.co.in/scoop-racer" />

        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://anstat.co.in/scoop-racer" />
        <meta
          property="og:title"
          content="SCOOP RACER | ANSTAT × SCOOPFUL 3D Arcade & Live Leaderboard"
        />
        <meta
          property="og:description"
          content="Collect More. Race Faster. Win Ice Cream. Play the 60-second 3D Scoop Racer challenge powered by ANSTAT & Scoopful."
        />
        <meta property="og:image" content="https://anstat.co.in/scoopful.png" />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:url" content="https://anstat.co.in/scoop-racer" />
        <meta
          name="twitter:title"
          content="SCOOP RACER | ANSTAT × SCOOPFUL 3D Arcade & Live Leaderboard"
        />
        <meta
          name="twitter:description"
          content="Race 3 lanes, collect scoops, and climb the monthly Scoopful leaderboard."
        />
        <meta name="twitter:image" content="https://anstat.co.in/scoopful.png" />

        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "WebPage",
                "@id": "https://anstat.co.in/scoop-racer#webpage",
                "url": "https://anstat.co.in/scoop-racer",
                "name": "SCOOP RACER | ANSTAT × SCOOPFUL 3D Arcade & Live Leaderboard",
                "description":
                  "Interactive 60-second 3D endless arcade game and server-verified competition leaderboard built by ANSTAT for Scoopful.",
                "isPartOf": { "@id": "https://anstat.co.in/#website" },
                "about": { "@id": "https://anstat.co.in/#organization" },
              },
              {
                "@type": "SoftwareApplication",
                "name": "Scoop Racer",
                "applicationCategory": "GameApplication",
                "operatingSystem": "Web Browser (Desktop & Mobile WebGL)",
                "url": "https://anstat.co.in/scoop-racer",
                "creator": { "@id": "https://anstat.co.in/#organization" },
                "offers": {
                  "@type": "Offer",
                  "price": "0",
                  "priceCurrency": "INR",
                },
              },
              {
                "@type": "BreadcrumbList",
                "itemListElement": [
                  { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://anstat.co.in/" },
                  {
                    "@type": "ListItem",
                    "position": 2,
                    "name": "Scoop Racer",
                    "item": "https://anstat.co.in/scoop-racer",
                  },
                ],
              },
            ],
          })}
        </script>
      </Helmet>

      <Navbar />

      <main className="pt-24 sm:pt-32">
        {/* SECTION 1: HERO */}
        <section className="px-4 sm:px-6 lg:px-8 pb-10 sm:pb-12 bg-gradient-to-b from-[#E8F3EB]/70 via-[#FFF8FB]/60 to-white border-b border-[#E1E9E2]">
          <div className="max-w-7xl mx-auto">
            <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Scoop Racer" }]} />

            <div className="max-w-4xl mx-auto text-center">
              <div className="inline-flex items-center gap-2 bg-[#18372A] text-white px-4 py-1.5 rounded-full text-xs font-extrabold tracking-widest uppercase mb-4 sm:mb-5 shadow-xs">
                <span className="w-2 h-2 rounded-full bg-[#F472B6]" aria-hidden="true" />
                <span>ANSTAT × SCOOPFUL</span>
              </div>

              <h1 className="text-[2rem] leading-[1.08] sm:text-5xl lg:text-6xl font-extrabold text-[#18372A] tracking-tight mb-3 sm:mb-4">
                SCOOP RACER
              </h1>

              <p className="text-lg sm:text-2xl font-bold text-[#16804A] mb-3 sm:mb-4">
                &ldquo;Collect More. Race Faster. Win Ice Cream.&rdquo;
              </p>

              <p className="text-sm sm:text-lg text-[#435149] max-w-2xl mx-auto mb-6 sm:mb-8 leading-relaxed">
                Race across three bustling lanes for 60 seconds, chain ice-cream streaks for multipliers, dodge city obstacles, and set a server-verified high score to win complimentary handcrafted ice cream from Scoopful.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
                <button
                  type="button"
                  onClick={() =>
                    scrollToSection(
                      deadlineInfo.isEnded ? "leaderboard" : "game-arena",
                      deadlineInfo.isEnded ? "hero_view_leaderboard" : "hero_play_now"
                    )
                  }
                  className="btn-primary w-full sm:w-auto text-base py-3.5 px-8 shadow-md cursor-pointer"
                >
                  <span>{deadlineInfo.isEnded ? "VIEW FINAL STANDINGS" : "PLAY NOW"}</span>
                  <svg className="w-4 h-4 ml-1" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection("leaderboard", "hero_view_leaderboard")}
                  className="btn-secondary w-full sm:w-auto text-base py-3.5 px-8 cursor-pointer"
                >
                  VIEW LEADERBOARD
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: FULL-SCREEN GAME CANVAS */}
        <section id="game-arena" className="w-full p-0 m-0 bg-[#18372A]">
          <ScoopRacerCanvas
            campaignInfo={campaignMeta}
            onScoreSubmitted={() => setLeaderboardRefresh((n) => n + 1)}
            onScrollToLeaderboard={() => scrollToSection("leaderboard", "post_game_leaderboard")}
          />
        </section>

        {/* SECTION 3: LIVE LEADERBOARD */}
        <LeaderboardSection
          refreshSignal={leaderboardRefresh}
          onCampaignLoaded={handleCampaignLoaded}
        />

        {/* SECTION 4: HOW TO WIN */}
        <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-white">
          <div className="max-w-7xl mx-auto">
            <div className="max-w-2xl mb-12">
              <div className="badge-emerald mb-3">Rules &amp; Scoring Guide</div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-[#18372A] tracking-tight">
                How to Play &amp; Win
              </h2>
              <p className="text-sm sm:text-base text-[#435149] mt-2">
                Every race uses the same fixed 60-second clock so every competitor faces an equal, verifiable challenge.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="bg-[#F4F7F4]/70 border border-[#E1E9E2] rounded-2xl p-6">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#16804A] mb-2">
                  01 · Register &amp; Drive
                </div>
                <h3 className="text-lg font-bold text-[#18372A] mb-2">60-Second Sprint</h3>
                <p className="text-xs sm:text-sm text-[#435149] leading-relaxed">
                  Enter your Instagram handle to lock in a server seed. Steer using Arrow keys or A/D on desktop, or swipe/tap on mobile. You have 3 lives per round.
                </p>
              </div>

              <div className="bg-[#F4F7F4]/70 border border-[#E1E9E2] rounded-2xl p-6">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#16804A] mb-2">
                  02 · Score Multipliers
                </div>
                <h3 className="text-lg font-bold text-[#18372A] mb-2">10 / 25 / 50 + Streaks</h3>
                <p className="text-xs sm:text-sm text-[#435149] leading-relaxed">
                  Cones, cups &amp; scoops award <strong>10 pts</strong>, Special Sundaes <strong>25 pts</strong>, and Golden Scoops <strong>50 pts</strong>. Chains of 5, 10, and 15 clean pickups boost multipliers up to 2x.
                </p>
              </div>

              <div className="bg-[#F4F7F4]/70 border border-[#E1E9E2] rounded-2xl p-6">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#16804A] mb-2">
                  03 · Fair Verification
                </div>
                <h3 className="text-lg font-bold text-[#18372A] mb-2">Server Replay Validation</h3>
                <p className="text-xs sm:text-sm text-[#435149] leading-relaxed">
                  Scores are re-computed from your signed run seed and input log on Hostinger before entering the database. If two racers tie, the earlier score ranks higher.
                </p>
              </div>

              <div className="bg-[#F4F7F4]/70 border border-[#E1E9E2] rounded-2xl p-6">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#16804A] mb-2">
                  04 · Winner Contact
                </div>
                <h3 className="text-lg font-bold text-[#18372A] mb-2">Instagram DM Verification</h3>
                <p className="text-xs sm:text-sm text-[#435149] leading-relaxed">
                  At month end, top leaderboard finishers with active prize-contact consent receive an official DM from ANSTAT / Scoopful on Instagram for reward fulfilment.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5: PRIZE SHOWCASE */}
        <section className="py-16 px-4 sm:px-6 lg:px-8 bg-[#F4F7F4] border-y border-[#E1E9E2]">
          <div className="max-w-7xl mx-auto">
            <div className="bg-white border border-[#C4DFC9] rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-center shadow-sm">
              <div className="lg:col-span-5 aspect-[4/3] lg:aspect-auto lg:h-full bg-[#F4F7F4] overflow-hidden border-b lg:border-b-0 lg:border-r border-[#E1E9E2]">
                <img
                  src="/scoopful.png"
                  alt="Scoopful handcrafted small-batch ice cream rewards"
                  width="800"
                  height="600"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="lg:col-span-7 p-7 sm:p-12">
                <span className="badge-emerald text-[11px] mb-3">Monthly Competition Reward</span>
                <h2 className="text-2xl sm:text-4xl font-extrabold text-[#18372A] tracking-tight mb-4">
                  Win Complimentary Scoopful Handcrafted Ice Cream
                </h2>
                <p className="text-sm sm:text-base text-[#435149] leading-relaxed mb-5">
                  Top-ranked monthly performers earn complimentary Scoopful small-batch eggless ice cream treats—crafted cleanly in Bengaluru and redeemed directly through verified winner coordination with Scoopful.
                </p>
                <ul className="space-y-2.5 text-sm text-[#18372A] mb-7">
                  <li className="flex items-start gap-2">
                    <span className="text-[#16804A] font-bold">✓</span>
                    <span>Monthly competition cycle preserves all previous champions in history</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-[#16804A] font-bold">✓</span>
                    <span>Up to 15 verified competition runs per player per 24-hour window</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-[#16804A] font-bold">✓</span>
                    <span>Delivery within active Bengaluru service zones or participating Scoopful outlets</span>
                  </li>
                </ul>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => scrollToSection("game-arena", "prize_play_cta")}
                    className="btn-primary py-3 px-6 text-sm cursor-pointer"
                  >
                    Race for the Top Spot →
                  </button>
                  <a
                    href="https://scoopful.in/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary py-3 px-5 text-sm"
                  >
                    Visit Scoopful.in ↗
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 6: CAMPAIGN DETAILS & RULES */}
        <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-white">
          <div className="max-w-5xl mx-auto">
            <div className="text-center mb-10">
              <div className="badge-emerald mb-3">Campaign Governance</div>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-[#18372A] tracking-tight">
                ANSTAT × SCOOPFUL Campaign Details
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-[#435149]">
              <div className="bg-[#F4F7F4]/60 border border-[#E1E9E2] rounded-2xl p-6">
                <h3 className="font-bold text-[#18372A] text-base mb-2">Partnership &amp; Delivery Coverage</h3>
                <p className="leading-relaxed mb-3">
                  Scoop Racer is engineered and operated by ANSTAT in partnership with{" "}
                  <Link to="/case-studies/scoopful" className="text-[#16804A] font-semibold hover:underline">
                    Scoopful
                  </Link>
                  . Anyone worldwide can play on desktop or mobile; physical Scoopful ice cream prize fulfilment applies within serviceable Bengaluru delivery zones or participating Bengaluru Scoopful outlets.
                </p>
                <p className="leading-relaxed text-xs text-[#68766E]">
                  Winners are verified against server-side gameplay replays and announced per monthly competition period at month end.
                </p>
              </div>

              <div className="bg-[#F4F7F4]/60 border border-[#E1E9E2] rounded-2xl p-6">
                <h3 className="font-bold text-[#18372A] text-base mb-2">Privacy, Consent &amp; Data Control</h3>
                <p className="leading-relaxed mb-3">
                  Only your Instagram handle and explicit competition consent are collected to associate scores and notify winners. Public leaderboards display masked handles (e.g. <code className="text-[#18372A]">@shi***r</code>) unless you explicitly opt in to full display.
                </p>
                <div className="flex flex-wrap gap-4 text-xs font-semibold">
                  <Link to="/privacy" className="text-[#16804A] hover:underline">
                    Privacy Policy
                  </Link>
                  <Link to="/terms" className="text-[#16804A] hover:underline">
                    Terms &amp; Conditions
                  </Link>
                  <Link to="/contact" className="text-[#16804A] hover:underline">
                    Build an Interactive Campaign with ANSTAT
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
