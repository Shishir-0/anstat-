import { Link } from "react-router-dom";
import { trackScoopRacerEvent } from "../../utils/analytics";

export default function ScoopRacerPromoBanner() {
  return (
    <section
      aria-label="ANSTAT x Scoopful Scoop Racer Campaign"
      className="py-12 px-4 sm:px-6 lg:px-8 bg-white border-t border-[#E1E9E2]"
    >
      <div className="max-w-7xl mx-auto">
        <div className="rounded-3xl border border-[#C4DFC9] bg-gradient-to-r from-[#F4F7F4] via-white to-[#E8F3EB]/60 p-6 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 shadow-xs">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="badge-emerald text-[11px]">ANSTAT × SCOOPFUL Campaign</span>
              <span className="text-xs font-semibold text-[#68766E]">3D Interactive Arcade &amp; Leaderboard</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#18372A] tracking-tight mb-2">
              Play Scoop Racer. Climb the Leaderboard. Win Free Scoopful Ice Cream.
            </h2>
            <p className="text-sm sm:text-base text-[#435149] leading-relaxed">
              Built to showcase interactive engineering meets brand growth for our client{" "}
              <Link to="/case-studies/scoopful" className="text-[#16804A] font-semibold hover:underline">
                Scoopful
              </Link>
              . Compete in 60-second verified 3D races on desktop or mobile for monthly handcrafted rewards.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 flex-shrink-0">
            <Link
              to="/scoop-racer"
              onClick={() => trackScoopRacerEvent("homepage_banner_play_click")}
              className="btn-primary py-3 px-6 text-sm"
            >
              <span>Play Scoop Racer</span>
              <svg className="w-4 h-4 ml-1" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M3 10a.75.75 0 01.75-.75h10.638L10.23 5.29a.75.75 0 111.04-1.08l5.5 5.25a.75.75 0 010 1.08l-5.5 5.25a.75.75 0 11-1.04-1.08l4.158-3.96H3.75A.75.75 0 013 10z"
                  clipRule="evenodd"
                />
              </svg>
            </Link>
            <Link to="/scoop-racer#leaderboard" className="btn-secondary py-3 px-5 text-sm">
              View Leaderboard
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
