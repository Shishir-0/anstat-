import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Breadcrumbs from "../components/Breadcrumbs";
import OrenEcosystemIllustration from "../components/OrenEcosystemIllustration";
import { OREN_URL, OREN_EXPLORE_URL, orenSkills, orenTiers } from "../data/oren";
import { trackOrenMarketplaceClick, trackPrimaryCtaClick } from "../utils/analytics";

export default function Marketplace() {
  const canonicalUrl = "https://anstat.co.in/marketplace";

  const schemaGraph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${canonicalUrl}#webpage`,
        "url": canonicalUrl,
        "name": "OREN Marketplace | Specialist AI Skills by ANSTAT",
        "description":
          "Discover OREN, an AI skills marketplace by ANSTAT offering downloadable specialist skill packages for business research, web development, graphic design, content writing, and SEO.",
        "isPartOf": {
          "@type": "WebSite",
          "@id": "https://anstat.co.in/#website",
          "name": "ANSTAT",
          "url": "https://anstat.co.in",
        },
        "breadcrumb": {
          "@type": "BreadcrumbList",
          "itemListElement": [
            {
              "@type": "ListItem",
              "position": 1,
              "name": "Home",
              "item": "https://anstat.co.in/",
            },
            {
              "@type": "ListItem",
              "position": 2,
              "name": "OREN Marketplace",
              "item": canonicalUrl,
            },
          ],
        },
      },
      {
        "@type": "CollectionPage",
        "@id": `${canonicalUrl}#collection`,
        "name": "OREN by ANSTAT — Specialist AI Skills Marketplace",
        "url": OREN_URL,
        "publisher": {
          "@type": "Organization",
          "@id": "https://anstat.co.in/#organization",
          "name": "ANSTAT",
          "url": "https://anstat.co.in",
        },
        "mainEntity": {
          "@type": "ItemList",
          "itemListElement": orenSkills.map((skill, idx) => ({
            "@type": "ListItem",
            "position": idx + 1,
            "name": skill.name,
            "description": skill.tagline,
            "url": OREN_EXPLORE_URL,
          })),
        },
      },
    ],
  };

  return (
    <div className="bg-white min-h-screen text-[#435149]">
      <Helmet>
        <title>OREN Marketplace | Specialist AI Skills by ANSTAT</title>
        <meta
          name="description"
          content="Discover OREN, an AI skills marketplace by ANSTAT. Explore five free downloadable specialist AI skill packages across outreach research, web craft, graphic design, copywriting, and SEO."
        />
        <meta
          name="keywords"
          content="OREN marketplace, OREN by ANSTAT, AI skills marketplace, SKILL.md packages, AI agent skills, Outreach Intelligence, Precision Web Craft, ATELIER, STORYFORGE, SEO Intelligence"
        />
        <link rel="canonical" href={canonicalUrl} />

        <meta property="og:type" content="website" />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:title" content="OREN Marketplace | Intelligence, Engineered into Skills | ANSTAT" />
        <meta
          property="og:description"
          content="Discover OREN, an AI skills marketplace by ANSTAT. Explore downloadable specialist skill packages designed to make AI agents and workflows more capable."
        />
        <meta property="og:image" content="https://anstat.co.in/AnLogo.png" />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="OREN Marketplace | Intelligence, Engineered into Skills | ANSTAT" />
        <meta
          name="twitter:description"
          content="Discover OREN, an AI skills marketplace by ANSTAT. Five free specialist AI skill packages ready for compatible AI workflows."
        />
        <meta name="twitter:image" content="https://anstat.co.in/AnLogo.png" />

        <script type="application/ld+json">{JSON.stringify(schemaGraph)}</script>
      </Helmet>

      <Navbar />

      <main className="pt-28 pb-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <Breadcrumbs
            items={[
              { label: "Home", to: "/" },
              { label: "OREN Marketplace" },
            ]}
          />

          {/* SECTION 1: Hero */}
          <section className="text-center max-w-4xl mx-auto mb-12 sm:mb-16">
            <div className="badge-emerald mb-4 sm:mb-5">
              <span className="w-2 h-2 rounded-full bg-[#16804A] animate-pulse" aria-hidden="true" />
              <span>OREN by ANSTAT &bull; AI Skills Marketplace</span>
            </div>

            <h1 className="text-[1.875rem] leading-[1.12] sm:text-5xl lg:text-6xl font-extrabold text-[#18372A] tracking-tight mb-4 sm:mb-6">
              Intelligence, Engineered into{" "}
              <span className="text-[#16804A]">Skills.</span>
            </h1>

            <p className="text-base sm:text-xl text-[#435149] max-w-3xl mx-auto leading-relaxed mb-7 sm:mb-8">
              Discover OREN, an AI skills marketplace by ANSTAT. Explore specialized,
              downloadable skill packages designed to make AI agents and workflows more
              useful, structured, and productive across real professional disciplines.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-10">
              <a
                href={OREN_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackOrenMarketplaceClick("marketplace_hero_primary", OREN_URL)}
                className="btn-primary w-full sm:w-auto text-base py-3.5 px-8 shadow-md"
              >
                <span>Explore OREN Marketplace</span>
                <svg className="w-4 h-4 ml-1" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z" />
                  <path d="M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z" />
                </svg>
              </a>

              <a
                href="#what-is-oren"
                className="btn-secondary w-full sm:w-auto text-base py-3.5 px-8"
              >
                Discover What is OREN
              </a>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-semibold text-[#68766E]">
              <span className="bg-[#F4F7F4] border border-[#E1E9E2] px-3.5 py-1.5 rounded-full text-[#18372A]">
                05 Free Skill Packages Live
              </span>
              <span className="bg-[#F4F7F4] border border-[#E1E9E2] px-3.5 py-1.5 rounded-full text-[#18372A]">
                Self-Contained SKILL.md ZIP Archives
              </span>
              <span className="bg-[#F4F7F4] border border-[#E1E9E2] px-3.5 py-1.5 rounded-full text-[#18372A]">
                Premium &amp; Enterprise Tiers Coming Soon
              </span>
            </div>
          </section>

          {/* SECTION 2: Signature 2D Illustration Animation */}
          <section aria-label="OREN AI Skills Ecosystem Interactive Illustration" className="mb-24">
            <OrenEcosystemIllustration />
          </section>

          {/* SECTION 3: What is OREN? */}
          <section id="what-is-oren" className="py-16 border-t border-[#E1E9E2] scroll-mt-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-5">
                <div className="badge-emerald mb-3">Product Overview</div>
                <h2 className="text-3xl sm:text-4xl font-extrabold text-[#18372A] tracking-tight mb-4">
                  What is OREN?
                </h2>
                <p className="text-base text-[#435149] leading-relaxed mb-4">
                  OREN (<span className="font-semibold text-[#18372A]">oren.anstat.co.in</span>) is
                  ANSTAT&apos;s AI skills marketplace—built around a straightforward engineering
                  principle: general-purpose AI models produce inconsistent output unless equipped
                  with structured domain workflows, references, and verification gates.
                </p>
                <p className="text-sm sm:text-base text-[#435149] leading-relaxed">
                  Rather than hiding prompts behind closed black boxes, OREN packages specialist
                  discipline knowledge into transparent, downloadable ZIP archives built around the{" "}
                  <code className="bg-[#F4F7F4] px-1.5 py-0.5 rounded border border-[#E1E9E2] text-xs">
                    SKILL.md
                  </code>{" "}
                  instruction format.
                </p>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="bg-[#F4F7F4]/80 border border-[#E1E9E2] rounded-2xl p-6">
                  <h3 className="text-base font-bold text-[#18372A] mb-2">
                    The Problem It Solves
                  </h3>
                  <p className="text-sm text-[#435149] leading-relaxed">
                    Ad-hoc one-line prompts lead to shallow research, unverified claims, brittle UI
                    code, and generic copy. Teams spend hours re-explaining quality bars on every task.
                  </p>
                </div>

                <div className="bg-[#F4F7F4]/80 border border-[#E1E9E2] rounded-2xl p-6">
                  <h3 className="text-base font-bold text-[#18372A] mb-2">
                    Why Specialized Skills Matter
                  </h3>
                  <p className="text-sm text-[#435149] leading-relaxed">
                    Each OREN skill equips a compatible AI environment with gated phases, discipline
                    references, schemas, and quality checklists—turning generalist models into reliable
                    specialist contributors.
                  </p>
                </div>

                <div className="bg-[#F4F7F4]/80 border border-[#E1E9E2] rounded-2xl p-6">
                  <h3 className="text-base font-bold text-[#18372A] mb-2">
                    How Discovery &amp; Usage Work
                  </h3>
                  <p className="text-sm text-[#435149] leading-relaxed">
                    Browse the library on OREN, inspect what is inside each archive, download the ZIP
                    package directly without payment in the Free tier, and follow the included README
                    to load it into your compatible AI tool.
                  </p>
                </div>

                <div className="bg-[#F4F7F4]/80 border border-[#E1E9E2] rounded-2xl p-6">
                  <h3 className="text-base font-bold text-[#18372A] mb-2">
                    Connection to ANSTAT
                  </h3>
                  <p className="text-sm text-[#435149] leading-relaxed">
                    OREN is built by ANSTAT&apos;s engineering, AI, design, and growth teams. While
                    OREN provides portable self-serve skill packages,{" "}
                    <Link to="/ai-solutions" className="text-[#16804A] font-semibold hover:underline">
                      ANSTAT AI
                    </Link>{" "}
                    delivers custom enterprise agents and integrated systems.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 4: Marketplace Experience (Actual OREN Skills & Tiers) */}
          <section className="py-16 border-t border-[#E1E9E2]">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
              <div className="max-w-2xl">
                <div className="badge-emerald mb-3">Live Marketplace Catalog</div>
                <h2 className="text-3xl sm:text-4xl font-extrabold text-[#18372A] tracking-tight mb-3">
                  Five Specialist Skill Packages Available Today
                </h2>
                <p className="text-base text-[#435149]">
                  Every skill below is live on{" "}
                  <a
                    href={OREN_EXPLORE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackOrenMarketplaceClick("marketplace_catalog_intro", OREN_EXPLORE_URL)}
                    className="text-[#16804A] font-semibold hover:underline"
                  >
                    oren.anstat.co.in/explore-skills
                  </a>{" "}
                  for free download as a self-contained ZIP package.
                </p>
              </div>
              <a
                href={OREN_EXPLORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackOrenMarketplaceClick("marketplace_catalog_header", OREN_EXPLORE_URL)}
                className="btn-secondary text-sm self-start md:self-auto"
              >
                Browse Full OREN Library →
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-14">
              {orenSkills.map((skill) => (
                <article
                  key={skill.id}
                  className="bg-white border border-[#E1E9E2] rounded-2xl p-6 shadow-xs hover:border-[#16804A] transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span
                        className="text-xs font-bold px-2.5 py-1 rounded-md"
                        style={{ backgroundColor: skill.accentBg, color: skill.accentColor }}
                      >
                        Skill {skill.number}
                      </span>
                      <span className="text-[11px] font-semibold text-[#16804A] bg-[#E8F3EB] px-2.5 py-0.5 rounded-full border border-[#C4DFC9]">
                        Free ZIP
                      </span>
                    </div>

                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#68766E] mb-1">
                      {skill.category}
                    </div>
                    <h3 className="text-xl font-bold text-[#18372A] mb-2">
                      {skill.name}
                    </h3>
                    <p className="text-xs font-semibold text-[#16804A] mb-3">
                      {skill.tagline}
                    </p>
                    <p className="text-sm text-[#435149] leading-relaxed mb-5">
                      {skill.description}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#E1E9E2] space-y-3">
                    <div className="text-[11px] text-[#68766E] font-medium">
                      {skill.compatibility}
                    </div>
                    <a
                      href={`${OREN_EXPLORE_URL}#${skill.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        trackOrenMarketplaceClick(
                          `marketplace_skill_${skill.id}`,
                          `${OREN_EXPLORE_URL}#${skill.id}`
                        )
                      }
                      className="text-xs font-bold text-[#16804A] hover:underline inline-flex items-center"
                    >
                      <span>View &amp; Download on OREN</span>
                      <svg className="w-3.5 h-3.5 ml-1" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z" />
                        <path d="M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z" />
                      </svg>
                    </a>
                  </div>
                </article>
              ))}
            </div>

            {/* Ecosystem Tiers */}
            <div className="bg-[#F4F7F4]/70 border border-[#E1E9E2] rounded-3xl p-6 sm:p-8">
              <h3 className="text-xl font-bold text-[#18372A] mb-6">
                OREN Ecosystem Tiers
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {orenTiers.map((tier) => (
                  <div
                    key={tier.name}
                    className="bg-white border border-[#E1E9E2] rounded-2xl p-6 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#68766E]">
                          {tier.tier}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            tier.status === "Available"
                              ? "bg-[#E8F3EB] text-[#16804A] border border-[#C4DFC9]"
                              : "bg-[#F4F7F4] text-[#68766E] border border-[#E1E9E2]"
                          }`}
                        >
                          {tier.status}
                        </span>
                      </div>
                      <h4 className="text-lg font-bold text-[#18372A] mb-2">
                        {tier.name}
                      </h4>
                      <p className="text-xs sm:text-sm text-[#435149] leading-relaxed mb-4">
                        {tier.summary}
                      </p>
                    </div>
                    <ul className="space-y-1.5 text-xs text-[#435149] pt-3 border-t border-[#E1E9E2]">
                      {tier.points.map((pt) => (
                        <li key={pt} className="flex items-start gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#16804A] mt-1.5 flex-shrink-0" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* SECTION 5: Why OREN? */}
          <section className="py-16 border-t border-[#E1E9E2]">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <div className="badge-emerald mb-3">Why OREN</div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-[#18372A] tracking-tight mb-4">
                Built for Real Workflows, Not Prompt Hype
              </h2>
              <p className="text-base text-[#435149]">
                Every package in OREN reflects how ANSTAT&apos;s engineering, design, research,
                and SEO teams work in practice.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[
                {
                  title: "Inspectable, Portable Markdown",
                  desc: "Skills ship as plain Markdown instructions, templates, JSON schemas, and checklists inside standard ZIP archives—so you can read every rule before running it.",
                },
                {
                  title: "Discipline-Gated Quality",
                  desc: "Instead of single-shot prompts, OREN skills enforce explicit phases, anti-fabrication guards, accessibility standards, and verification rubrics.",
                },
                {
                  title: "Model-Agnostic Compatibility",
                  desc: "Designed around the SKILL.md agent skill pattern so compatible AI coding and research environments can adopt the same operating standards.",
                },
                {
                  title: "Backed by Active Implementation Teams",
                  desc: "Need custom private skills, internal RAG, or full automation systems for your company? ANSTAT builds tailored AI architectures directly alongside your team.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="bg-white border border-[#E1E9E2] rounded-2xl p-7 shadow-xs"
                >
                  <h3 className="text-lg font-bold text-[#18372A] mb-2">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#435149] leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* SECTION 6: Final CTA */}
          <section className="mt-8 rounded-3xl bg-[#18372A] text-white p-8 sm:p-14 text-center">
            <div className="inline-flex items-center gap-2 bg-white/10 px-3.5 py-1 rounded-full text-xs font-semibold text-[#8FE3B0] mb-4">
              OREN by ANSTAT
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight mb-4">
              Explore a More Capable AI Ecosystem.
            </h2>
            <p className="text-sm sm:text-lg text-gray-200 max-w-2xl mx-auto mb-8 leading-relaxed">
              Visit OREN to browse all five free downloadable skill packages, or speak with
              ANSTAT about engineering custom AI agents and automation for your organization.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <a
                href={OREN_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackOrenMarketplaceClick("marketplace_final_cta", OREN_URL)}
                className="btn-primary text-base py-3.5 px-8 w-full sm:w-auto shadow-md"
              >
                <span>Explore OREN Marketplace</span>
                <svg className="w-4 h-4 ml-1" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z" />
                  <path d="M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z" />
                </svg>
              </a>
              <Link
                to="/contact"
                onClick={() => trackPrimaryCtaClick("marketplace_final_cta", "Discuss Custom AI")}
                className="px-7 py-3.5 rounded-full border border-white/25 text-white text-sm sm:text-base font-semibold hover:bg-white hover:text-[#18372A] transition-colors w-full sm:w-auto"
              >
                Discuss Custom AI Solutions
              </Link>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
