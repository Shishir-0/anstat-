import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Breadcrumbs from "../components/Breadcrumbs";
import { caseStudies } from "../data/caseStudies";
import { trackCaseStudyView, trackPrimaryCtaClick } from "../utils/analytics";

const categories = [
  { id: "all", label: "All Work" },
  { id: "business", label: "ANSTAT Business Solutions" },
  { id: "ai", label: "ANSTAT AI" },
  { id: "technology", label: "ANSTAT Technology" },
  { id: "growth", label: "ANSTAT Growth & Media" },
];

export default function CaseStudies() {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedProjectModal, setSelectedProjectModal] = useState(null);

  const filteredProjects = useMemo(() => {
    if (selectedCategory === "all") return caseStudies;
    return caseStudies.filter((p) => p.divisions.includes(selectedCategory));
  }, [selectedCategory]);

  const openModal = (project) => {
    setSelectedProjectModal(project);
    trackCaseStudyView(project.slug, project.client, "case_studies_modal");
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setSelectedProjectModal(null);
      }
    };

    if (selectedProjectModal) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "unset";
    }

    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedProjectModal]);

  return (
    <div className="bg-white min-h-screen text-[#435149]">
      <Helmet>
        <title>Our Work &amp; Technical Case Studies | Mapo Spatial, Scoopful &amp; Clients | ANSTAT</title>
        <meta
          name="description"
          content="Explore ANSTAT's portfolio including our Official Consulting & Automation Partnership with Mapo Spatial, sales and outreach automation for Scoopful, and software, AI, and growth engagements."
        />
        <meta
          name="keywords"
          content="ANSTAT case studies, Mapo Spatial consulting partner, Scoopful sales automation, client portfolio, software engineering, AI agents, business solutions, Dusk Enterprise, Universal PU College"
        />
        <link rel="canonical" href="https://anstat.co.in/case-studies" />

        {/* Open Graph */}
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://anstat.co.in/case-studies" />
        <meta property="og:title" content="Our Work & Technical Case Studies | ANSTAT" />
        <meta
          property="og:description"
          content="Explore ANSTAT's portfolio including Mapo Spatial, Scoopful, Dusk Enterprise, Universal PU College, UK GradLink, LVBL, and Coastal Catch Co."
        />
        <meta property="og:image" content="https://anstat.co.in/AnLogo.png" />

        {/* Twitter */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:url" content="https://anstat.co.in/case-studies" />
        <meta name="twitter:title" content="Our Work & Technical Case Studies | ANSTAT" />
        <meta
          name="twitter:description"
          content="Explore ANSTAT's portfolio including Mapo Spatial, Scoopful, Dusk Enterprise, Universal PU College, UK GradLink, LVBL, and Coastal Catch Co."
        />
        <meta name="twitter:image" content="https://anstat.co.in/AnLogo.png" />

        {/* Structured Data: WebPage, BreadcrumbList & ItemList */}
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebPage",
            "@id": "https://anstat.co.in/case-studies#webpage",
            "url": "https://anstat.co.in/case-studies",
            "name": "Our Work & Technical Case Studies | ANSTAT",
            "description":
              "Documented commercial case studies, strategic consulting partnerships, and technical demonstrations across automation, software development, AI systems, and growth marketing.",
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
                  "name": "Our Work",
                  "item": "https://anstat.co.in/case-studies",
                },
              ],
            },
            "mainEntity": {
              "@type": "ItemList",
              "itemListElement": caseStudies.map((item, idx) => ({
                "@type": "ListItem",
                "position": idx + 1,
                "url": `https://anstat.co.in/case-studies/${item.slug}`,
                "item": {
                  "@type": "CreativeWork",
                  "name": item.title,
                  "about": item.sector,
                  "description": item.overview,
                  "url": `https://anstat.co.in/case-studies/${item.slug}`,
                  "creator": {
                    "@type": "Organization",
                    "name": "ANSTAT",
                    "url": "https://anstat.co.in",
                  },
                },
              })),
            },
          })}
        </script>
      </Helmet>

      <Navbar />

      <main className="pt-28 pb-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <Breadcrumbs
            items={[
              { label: "Home", to: "/" },
              { label: "Our Work & Case Studies" },
            ]}
          />

          {/* Hero Section */}
          <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
            <div className="badge-emerald mb-4">Evidence-Based Portfolio</div>
            <h1 className="text-[1.875rem] leading-[1.12] sm:text-5xl lg:text-6xl font-extrabold text-[#18372A] tracking-tight mb-4">
              Our Work
            </h1>
            <p className="text-lg sm:text-2xl font-bold text-[#16804A] mb-3 sm:mb-4">
              Strategic partnerships, engineered automation, and verifiable client outcomes.
            </p>
            <p className="text-base sm:text-lg text-[#435149] leading-relaxed">
              ANSTAT delivers consulting and automation partnerships, sales workflow automation,
              production software platforms, applied AI systems, and commercial growth campaigns.
              Every case study documents verified engagements or internal R&amp;D architecture.
            </p>
          </div>

          {/* Category Filter Navigation */}
          <div className="sticky top-16 sm:top-20 z-30 bg-white/95 backdrop-blur-md py-3 sm:py-4 mb-10 sm:mb-12 border-b border-[#E1E9E2]">
            <div
              role="tablist"
              aria-label="Filter projects by division"
              className="flex flex-nowrap sm:flex-wrap items-center justify-start sm:justify-center gap-2 overflow-x-auto pb-1 max-w-4xl mx-auto"
            >
              {categories.map((cat) => {
                const isActive = selectedCategory === cat.id;
                const count =
                  cat.id === "all"
                    ? caseStudies.length
                    : caseStudies.filter((p) => p.divisions.includes(cat.id)).length;

                return (
                  <button
                    key={cat.id}
                    id={`filter-${cat.id}`}
                    role="tab"
                    aria-selected={isActive}
                    aria-controls="projects-grid"
                    tabIndex={0}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`min-h-[44px] whitespace-nowrap flex-shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#16804A] focus-visible:ring-offset-2 ${
                      isActive
                        ? "bg-[#16804A] text-white border border-[#16804A] shadow-xs"
                        : "bg-[#F4F7F4] text-[#18372A] hover:bg-[#E8F3EB] border border-[#E1E9E2]"
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-semibold ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-[#E1E9E2] text-[#435149]"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section Summary Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-8 border-b border-[#E1E9E2] gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#16804A] block mb-1">
                Portfolio Deliverables
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-[#18372A]">
                {selectedCategory === "all"
                  ? "All Documented Partnerships, Projects & Demonstrations"
                  : categories.find((c) => c.id === selectedCategory)?.label}
              </h2>
            </div>
            <span className="text-xs font-semibold text-[#68766E] bg-[#F4F7F4] border border-[#E1E9E2] px-3 py-1 rounded-full self-start sm:self-auto">
              Showing {filteredProjects.length} of {caseStudies.length} Deliverables
            </span>
          </div>

          {/* Projects Grid */}
          <div id="projects-grid" className="grid grid-cols-1 md:grid-cols-2 gap-10 mb-20">
            {filteredProjects.map((project, idx) => {
              const isPartnership = Boolean(project.isStrategicPartnership);
              return (
                <motion.article
                  key={project.id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: Math.min(idx * 0.04, 0.25) }}
                  className={`${
                    isPartnership
                      ? "md:col-span-2 border-2 border-[#C4DFC9] bg-gradient-to-br from-[#F4F7F4]/70 via-white to-[#E8F3EB]/30"
                      : "bg-white border border-[#E1E9E2]"
                  } rounded-3xl overflow-hidden shadow-xs hover:border-[#16804A] transition-all flex flex-col justify-between`}
                >
                  <div>
                    {/* Visual Asset Container */}
                    <div
                      className={`${
                        isPartnership ? "aspect-[21/9] min-h-[220px] bg-white p-8 flex items-center justify-center" : "aspect-[16/9] bg-[#F4F7F4]"
                      } w-full relative overflow-hidden border-b border-[#E1E9E2]`}
                    >
                      {project.imageMode === "logo-stage" ? (
                        <img
                          src={project.image}
                          alt={`${project.client} official logo`}
                          width="513"
                          height="213"
                          loading="lazy"
                          decoding="async"
                          className="max-h-36 sm:max-h-44 w-auto object-contain relative z-10"
                        />
                      ) : (
                        <img
                          src={project.image}
                          alt={`${project.title} interface showcase`}
                          width="800"
                          height="450"
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover transition-transform duration-500 hover:scale-102"
                        />
                      )}

                      <div className="absolute top-4 left-4 flex flex-wrap gap-2 z-20">
                        <span
                          className={`text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full border shadow-xs ${
                            isPartnership
                              ? "bg-[#18372A] text-white border-[#18372A]"
                              : "bg-white/95 backdrop-blur-xs text-[#16804A] border-[#E1E9E2]"
                          }`}
                        >
                          {project.partnershipBadge || project.category}
                        </span>
                        <span className="text-xs font-semibold text-[#18372A] bg-[#F4F7F4]/95 backdrop-blur-xs px-3 py-1 rounded-full border border-[#E1E9E2]">
                          {project.divisionBadge}
                        </span>
                      </div>

                      {project.website && (
                        <div className="absolute bottom-3 right-3 z-20">
                          <span className="text-[11px] font-semibold text-[#16804A] bg-white/95 backdrop-blur-xs px-2.5 py-1 rounded-md border border-[#E1E9E2] shadow-xs flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#16804A]" />
                            <span>Live Client</span>
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Content Container */}
                    <div className="p-8">
                      <div className="text-xs font-bold uppercase tracking-wider text-[#68766E] mb-2">
                        {project.sector}
                      </div>
                      <h3 className="text-2xl font-bold text-[#18372A] mb-3">
                        <Link
                          to={`/case-studies/${project.slug}`}
                          onClick={() =>
                            trackCaseStudyView(project.slug, project.client, "case_studies_title")
                          }
                          className="hover:text-[#16804A] transition-colors"
                        >
                          {project.title}
                        </Link>
                      </h3>
                      <p className="text-sm text-[#435149] font-medium mb-6 leading-relaxed">
                        {project.overview}
                      </p>

                      <div className="space-y-4 text-xs sm:text-sm text-[#435149] mb-6">
                        <div className="bg-[#F4F7F4] p-4 rounded-xl border border-[#E1E9E2]">
                          <strong className="text-[#18372A] block mb-1">
                            The Challenge:
                          </strong>
                          <p>{project.challenge}</p>
                        </div>

                        <div>
                          <strong className="text-[#18372A] block mb-2 font-semibold">
                            ANSTAT Implementation Scope:
                          </strong>
                          <ul className="space-y-1.5 pl-1">
                            {project.scope.map((item) => (
                              <li key={item} className="flex items-start">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#16804A] mt-1.5 mr-2 flex-shrink-0" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="bg-[#E8F3EB] p-4 rounded-xl border border-[#C4DFC9]">
                          <strong className="text-[#16804A] block mb-1">
                            Outcome &amp; Value:
                          </strong>
                          <p className="text-[#18372A] font-medium">
                            {project.outcome}
                          </p>
                        </div>
                      </div>

                      {/* Tech stack */}
                      <div className="pt-4 border-t border-[#E1E9E2] flex flex-wrap gap-1.5">
                        {project.technologies.map((tech) => (
                          <span
                            key={tech}
                            className="text-xs font-medium text-[#18372A] bg-[#F4F7F4] px-2.5 py-1 rounded-md border border-[#E1E9E2]"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="px-8 pb-8 pt-0 flex flex-col sm:flex-row items-center gap-3">
                    <Link
                      to={`/case-studies/${project.slug}`}
                      onClick={() =>
                        trackCaseStudyView(project.slug, project.client, "case_studies_button")
                      }
                      className="btn-primary text-xs py-2.5 px-5 flex-1 w-full justify-center shadow-xs"
                    >
                      Read Full Case Study
                    </Link>

                    <button
                      type="button"
                      onClick={() => openModal(project)}
                      className="btn-secondary text-xs py-2.5 px-4 w-full sm:w-auto justify-center cursor-pointer"
                    >
                      Quick Preview
                    </button>

                    {project.website && (
                      <a
                        href={project.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary text-xs py-2.5 px-4 w-full sm:w-auto justify-center"
                      >
                        <span>Visit Website</span>
                        <svg className="w-3.5 h-3.5 ml-1" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                          <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z" />
                          <path d="M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z" />
                        </svg>
                      </a>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </div>

          {/* Bottom Consultation Banner */}
          <section className="bg-[#F4F7F4] border border-[#E1E9E2] rounded-3xl p-8 sm:p-12 text-center">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#18372A] mb-4">
              Have a Project with Similar Requirements?
            </h2>
            <p className="text-sm sm:text-base text-[#435149] max-w-xl mx-auto mb-8 leading-relaxed">
              We apply our consulting frameworks, workflow automation, and production engineering
              to custom client challenges. Share your scope for an objective technical review.
            </p>
            <Link
              to="/contact"
              onClick={() => trackPrimaryCtaClick("case_studies_bottom", "Discuss Your Project")}
              className="btn-primary w-full max-w-[290px] sm:w-auto sm:max-w-none min-h-[48px] text-sm sm:text-base py-3 px-6 sm:py-3.5 sm:px-8 shadow-sm"
            >
              Discuss Your Project
            </Link>
          </section>
        </div>
      </main>

      {/* Accessible Quick Preview Modal */}
      <AnimatePresence>
        {selectedProjectModal && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-project-title"
            className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 sm:p-6 bg-black/50 backdrop-blur-xs"
            onClick={() => setSelectedProjectModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 15 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto border border-[#E1E9E2] shadow-2xl p-6 sm:p-10 relative text-left"
            >
              <button
                type="button"
                onClick={() => setSelectedProjectModal(null)}
                aria-label="Close case study details"
                className="absolute top-6 right-6 w-9 h-9 rounded-full bg-[#F4F7F4] hover:bg-[#E1E9E2] border border-[#E1E9E2] flex items-center justify-center text-[#18372A] transition-colors cursor-pointer"
              >
                ✕
              </button>

              <div className="pr-12 mb-6">
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className="badge-emerald text-[11px]">
                    {selectedProjectModal.partnershipBadge || selectedProjectModal.category}
                  </span>
                  <span className="text-xs font-semibold text-[#18372A] bg-[#F4F7F4] border border-[#E1E9E2] px-2.5 py-0.5 rounded-full">
                    {selectedProjectModal.divisionBadge}
                  </span>
                  <span className="text-xs text-[#68766E]">
                    {selectedProjectModal.sector}
                  </span>
                </div>
                <h3
                  id="modal-project-title"
                  className="text-2xl sm:text-3xl font-extrabold text-[#18372A] leading-tight"
                >
                  {selectedProjectModal.title}
                </h3>
              </div>

              <div
                className={`aspect-[16/9] w-full rounded-2xl overflow-hidden border border-[#E1E9E2] mb-8 ${
                  selectedProjectModal.imageMode === "logo-stage"
                    ? "bg-white flex items-center justify-center p-8"
                    : "bg-[#F4F7F4]"
                }`}
              >
                <img
                  src={selectedProjectModal.image}
                  alt={`${selectedProjectModal.title} visual demonstration`}
                  className={
                    selectedProjectModal.imageMode === "logo-stage"
                      ? "max-h-36 w-auto object-contain"
                      : "w-full h-full object-cover"
                  }
                />
              </div>

              <div className="mb-6">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#16804A] mb-1.5">
                  Client &amp; Engagement Context
                </h4>
                <p className="text-sm text-[#435149] leading-relaxed">
                  {selectedProjectModal.clientContext}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                <div className="bg-[#F4F7F4] p-5 rounded-2xl border border-[#E1E9E2]">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#18372A] mb-2">
                    The Operational Challenge
                  </h4>
                  <p className="text-xs sm:text-sm text-[#435149] leading-relaxed">
                    {selectedProjectModal.challenge}
                  </p>
                </div>
                <div className="bg-[#F4F7F4] p-5 rounded-2xl border border-[#E1E9E2]">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#18372A] mb-2">
                    Key Objectives
                  </h4>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-[#435149]">
                    {selectedProjectModal.objectives.map((obj) => (
                      <li key={obj} className="flex items-start">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#16804A] mt-1.5 mr-2 flex-shrink-0" />
                        <span>{obj}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mb-6">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#16804A] mb-1.5">
                  Approach &amp; Implementation
                </h4>
                <p className="text-sm text-[#435149] leading-relaxed mb-4">
                  {selectedProjectModal.solutionArchitecture}
                </p>
                <div className="bg-white p-4 rounded-xl border border-[#E1E9E2]">
                  <strong className="text-xs uppercase tracking-wider text-[#18372A] block mb-2 font-bold">
                    Scope &amp; Processes Implemented:
                  </strong>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-[#435149]">
                    {selectedProjectModal.scope.map((item) => (
                      <li key={item} className="flex items-start">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#16804A] mt-1.5 mr-2 flex-shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="bg-[#E8F3EB] p-5 rounded-2xl border border-[#C4DFC9] mb-8">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#16804A] mb-1">
                  Business Value &amp; Outcome
                </h4>
                <p className="text-sm font-medium text-[#18372A] leading-relaxed">
                  {selectedProjectModal.outcome}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4">
                <Link
                  to={`/case-studies/${selectedProjectModal.slug}`}
                  onClick={() => setSelectedProjectModal(null)}
                  className="btn-primary text-sm py-3 px-6 w-full sm:w-auto text-center justify-center shadow-xs"
                >
                  Open Dedicated Case Study Page
                </Link>
                <Link
                  to="/contact"
                  onClick={() => setSelectedProjectModal(null)}
                  className="btn-secondary text-sm py-3 px-6 w-full sm:w-auto text-center justify-center"
                >
                  Discuss a Similar Project
                </Link>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
