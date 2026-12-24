import { Link } from "react-router-dom";
import { OREN_URL } from "../data/oren";
import { trackOrenMarketplaceClick } from "../utils/analytics";

export default function OrenSpotlight() {
  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 bg-[#F4F7F4]/70 border-y border-[#E1E9E2]">
      <div className="max-w-7xl mx-auto">
        <div className="bg-white border border-[#C4DFC9] rounded-3xl p-8 sm:p-12 shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <div className="badge-emerald mb-4">ANSTAT Product Ecosystem</div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-[#18372A] tracking-tight mb-4">
                OREN Marketplace: Specialist Skills for AI Agents
              </h2>
              <p className="text-sm sm:text-base text-[#435149] leading-relaxed mb-6">
                Alongside our custom software and AI engineering services, ANSTAT builds{" "}
                <strong className="text-[#18372A]">OREN</strong>—a curated AI skills
                marketplace offering downloadable specialist skill packages ({" "}
                <code className="text-xs bg-[#F4F7F4] px-1.5 py-0.5 rounded border border-[#E1E9E2]">
                  SKILL.md
                </code>{" "}
                ZIP archives) across B2B outreach research, web craft, graphic design,
                scriptwriting, and technical SEO.
              </p>

              <div className="flex flex-wrap gap-2 mb-8">
                {[
                  "Outreach Intelligence",
                  "Precision Web Craft",
                  "ATELIER",
                  "STORYFORGE",
                  "SEO Intelligence",
                ].map((skill) => (
                  <span
                    key={skill}
                    className="text-xs font-semibold text-[#18372A] bg-[#F4F7F4] border border-[#E1E9E2] px-3 py-1 rounded-full"
                  >
                    {skill}
                  </span>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <a
                  href={OREN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackOrenMarketplaceClick("homepage_spotlight_primary", OREN_URL)}
                  className="btn-primary text-sm py-3 px-6"
                >
                  <span>Explore OREN Marketplace</span>
                  <svg className="w-4 h-4 ml-1" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z" />
                    <path d="M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z" />
                  </svg>
                </a>

                <Link
                  to="/marketplace"
                  className="btn-secondary text-sm py-3 px-6"
                >
                  Discover What OREN Is →
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#F4F7F4] border border-[#E1E9E2] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E1E9E2] pb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-[#16804A]">
                  OREN by ANSTAT
                </span>
                <span className="text-[11px] font-semibold text-[#18372A] bg-white px-2.5 py-0.5 rounded-full border border-[#E1E9E2]">
                  oren.anstat.co.in
                </span>
              </div>
              <ul className="space-y-3 text-xs sm:text-sm text-[#435149]">
                <li className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16804A] mt-2 flex-shrink-0" />
                  <span>
                    <strong className="text-[#18372A]">05 Free Downloadable Packages:</strong>{" "}
                    Ready for compatible AI environments with transparent Markdown workflows.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16804A] mt-2 flex-shrink-0" />
                  <span>
                    <strong className="text-[#18372A]">Discipline-Gated Standards:</strong>{" "}
                    Built with checklists, references, and verification rubrics instead of generic prompts.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16804A] mt-2 flex-shrink-0" />
                  <span>
                    <strong className="text-[#18372A]">Ecosystem Roadmap:</strong>{" "}
                    Free tier live today; Premium &amp; Enterprise tiers previewed as Coming Soon.
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
