import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { caseStudies } from "../data/caseStudies";
import { trackCaseStudyView, trackPrimaryCtaClick } from "../utils/analytics";

const clientProjects = caseStudies.filter((p) => p.category !== "Internal R&D Prototype");
const featuredPartnership = clientProjects.find((p) => p.isStrategicPartnership);
const portfolioCards = clientProjects.filter((p) => !p.isStrategicPartnership);

export default function SelectedWork() {
  return (
    <section id="work" className="py-24 px-4 sm:px-6 lg:px-8 bg-white">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-14 gap-6">
          <div className="max-w-2xl">
            <div className="badge-emerald mb-3">Selected Client Work &amp; Partnerships</div>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#18372A] tracking-tight">
              Proven Engineering, Automation &amp; Growth Partnerships
            </h2>
            <p className="text-base sm:text-lg text-[#435149] mt-3">
              From long-term consulting and automation partnerships to dedicated sales workflows
              and custom software platforms, explore how ANSTAT delivers practical execution.
            </p>
          </div>
          <Link
            to="/case-studies"
            className="btn-secondary self-start md:self-auto text-sm"
          >
            <span>View All Case Studies</span>
            <svg className="w-4 h-4 ml-1" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path
                fillRule="evenodd"
                d="M3 10a.75.75 0 01.75-.75h10.638L10.23 5.29a.75.75 0 111.04-1.08l5.5 5.25a.75.75 0 010 1.08l-5.5 5.25a.75.75 0 11-1.04-1.08l4.158-3.96H3.75A.75.75 0 013 10z"
                clipRule="evenodd"
              />
            </svg>
          </Link>
        </div>

        {/* Featured Official Partnership: Mapo Spatial */}
        {featuredPartnership && (
          <motion.article
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45 }}
            className="mb-12 rounded-3xl border-2 border-[#C4DFC9] bg-gradient-to-br from-[#F4F7F4]/90 via-white to-[#E8F3EB]/40 overflow-hidden shadow-sm hover:border-[#16804A] transition-all"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              {/* Official Brand Visual Stage */}
              <div className="lg:col-span-5 bg-white border-b lg:border-b-0 lg:border-r border-[#E1E9E2] p-8 sm:p-10 flex flex-col items-center justify-center relative">
                <div
                  className="absolute inset-0 opacity-[0.04] pointer-events-none"
                  style={{
                    backgroundImage:
                      "radial-gradient(#18372A 1px, transparent 1px)",
                    backgroundSize: "18px 18px",
                  }}
                  aria-hidden="true"
                />
                <span className="relative z-10 inline-flex items-center gap-2 bg-[#18372A] text-white text-[11px] font-bold uppercase tracking-wider px-3.5 py-1.5 rounded-full mb-6 shadow-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4ADE80]" />
                  <span>{featuredPartnership.partnershipBadge}</span>
                </span>
                <img
                  src={featuredPartnership.image}
                  alt="Mapo Spatial official logo"
                  width="513"
                  height="213"
                  loading="lazy"
                  decoding="async"
                  className="relative z-10 max-h-36 w-auto object-contain"
                />
                <p className="relative z-10 text-xs font-medium text-[#68766E] mt-5 text-center">
                  GIS &bull; Scan-to-BIM &bull; Reality Capture &bull; Digital Twins
                </p>
              </div>

              {/* Partnership Details */}
              <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="badge-emerald text-[11px]">
                      Strategic Partnership
                    </span>
                    <span className="text-xs font-semibold text-[#68766E]">
                      {featuredPartnership.sector}
                    </span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-extrabold text-[#18372A] tracking-tight mb-3">
                    {featuredPartnership.title}
                  </h3>

                  <p className="text-sm sm:text-base text-[#18372A] font-semibold mb-3">
                    ANSTAT is the Official Consulting &amp; Automation Partner for Mapo Spatial.
                  </p>

                  <p className="text-sm text-[#435149] leading-relaxed mb-6">
                    {featuredPartnership.overview}
                  </p>

                  {/* 3 Intersection Pillars */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
                    {featuredPartnership.approach?.map((item) => (
                      <div
                        key={item.pillar}
                        className="bg-white border border-[#E1E9E2] rounded-xl p-3.5"
                      >
                        <div className="text-xs font-bold text-[#16804A] mb-1">
                          {item.pillar}
                        </div>
                        <p className="text-xs text-[#435149] leading-snug">
                          {item.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-5 border-t border-[#E1E9E2] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      to={`/case-studies/${featuredPartnership.slug}`}
                      onClick={() =>
                        trackCaseStudyView(
                          featuredPartnership.slug,
                          featuredPartnership.client,
                          "homepage_featured_partnership"
                        )
                      }
                      className="btn-primary text-xs sm:text-sm py-2.5 px-5"
                    >
                      <span>Explore Partnership Case Study</span>
                      <svg className="w-4 h-4 ml-1" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path
                          fillRule="evenodd"
                          d="M3 10a.75.75 0 01.75-.75h10.638L10.23 5.29a.75.75 0 111.04-1.08l5.5 5.25a.75.75 0 010 1.08l-5.5 5.25a.75.75 0 11-1.04-1.08l4.158-3.96H3.75A.75.75 0 013 10z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </Link>

                    <a
                      href={featuredPartnership.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary text-xs sm:text-sm py-2.5 px-4"
                    >
                      <span>Visit mapospatial.com</span>
                      <svg className="w-3.5 h-3.5 ml-1" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z" />
                        <path d="M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z" />
                      </svg>
                    </a>
                  </div>

                  <a
                    href="#enquiry"
                    onClick={() =>
                      trackPrimaryCtaClick(
                        "mapo_spatial_card",
                        "Discuss Consulting & Automation"
                      )
                    }
                    className="text-xs font-bold text-[#16804A] hover:underline"
                  >
                    Discuss a similar partnership →
                  </a>
                </div>
              </div>
            </div>
          </motion.article>
        )}

        {/* Client Portfolio Grid (Scoopful + Verified Client Engagements) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {portfolioCards.map((p, idx) => (
            <motion.article
              key={p.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: Math.min(idx * 0.06, 0.3) }}
              className="bg-white border border-[#E1E9E2] rounded-2xl overflow-hidden shadow-xs hover:border-[#16804A] transition-all flex flex-col justify-between"
            >
              <div>
                {/* Visual Asset Container */}
                <div className="aspect-[16/9] w-full bg-[#F4F7F4] relative overflow-hidden border-b border-[#E1E9E2]">
                  <img
                    src={p.image}
                    alt={`${p.title} visual showcase`}
                    width="800"
                    height="450"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-500 hover:scale-102"
                  />
                  <div className="absolute top-3 left-3 flex flex-wrap gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider bg-white/95 backdrop-blur-xs text-[#18372A] px-3 py-1 rounded-full border border-[#E1E9E2] shadow-xs">
                      {p.divisionBadge}
                    </span>
                  </div>
                </div>

                <div className="p-6 sm:p-8">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#68766E] mb-1.5">
                    {p.sector}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold text-[#18372A] mb-4">
                    <Link
                      to={`/case-studies/${p.slug}`}
                      onClick={() => trackCaseStudyView(p.slug, p.client, "homepage_card_title")}
                      className="hover:text-[#16804A] transition-colors"
                    >
                      {p.title}
                    </Link>
                  </h3>

                  <div className="space-y-3.5 text-xs sm:text-sm text-[#435149] mb-6">
                    <div>
                      <strong className="text-[#18372A] font-semibold block mb-0.5">
                        The Challenge:
                      </strong>
                      <p>{p.challenge}</p>
                    </div>

                    <div>
                      <strong className="text-[#18372A] font-semibold block mb-0.5">
                        ANSTAT Contribution:
                      </strong>
                      <p>{p.overview}</p>
                    </div>

                    <div>
                      <strong className="text-[#18372A] font-semibold block mb-0.5">
                        Outcome:
                      </strong>
                      <p className="text-[#16804A] font-medium">{p.outcome}</p>
                    </div>
                  </div>

                  {/* Technologies */}
                  <div className="pt-4 border-t border-[#E1E9E2] flex flex-wrap gap-1.5">
                    {p.technologies.map((tech) => (
                      <span
                        key={tech}
                        className="text-[11px] font-medium text-[#18372A] bg-[#F4F7F4] px-2.5 py-0.5 rounded-md border border-[#E1E9E2]"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="px-6 pb-6 sm:px-8 sm:pb-8 pt-0 flex flex-wrap items-center justify-between gap-3">
                <Link
                  to={`/case-studies/${p.slug}`}
                  onClick={() => trackCaseStudyView(p.slug, p.client, "homepage_card_link")}
                  className="text-xs font-bold text-[#16804A] hover:text-[#12693C] inline-flex items-center"
                >
                  <span>Read Full Case Study</span>
                  <svg className="w-3.5 h-3.5 ml-1" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path
                      fillRule="evenodd"
                      d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z"
                      clipRule="evenodd"
                    />
                  </svg>
                </Link>

                {p.website && (
                  <a
                    href={p.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-[#18372A] hover:text-[#16804A] inline-flex items-center gap-1 bg-[#F4F7F4] hover:bg-[#E8F3EB] px-2.5 py-1 rounded-lg border border-[#E1E9E2] transition-colors"
                  >
                    <span>Visit {p.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}</span>
                    <svg className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z" />
                      <path d="M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z" />
                    </svg>
                  </a>
                )}
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
