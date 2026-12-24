import { useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import Navbar from "../components/Navbar";
import Breadcrumbs from "../components/Breadcrumbs";
import { caseStudies, getCaseStudyBySlug } from "../data/caseStudies";
import { trackCaseStudyView, trackPrimaryCtaClick } from "../utils/analytics";
import NotFound from "./NotFound";

export default function CaseStudyDetail() {
  const { slug } = useParams();
  const project = getCaseStudyBySlug(slug);

  useEffect(() => {
    if (project) {
      trackCaseStudyView(project.slug, project.client, "case_study_detail_page");
    }
  }, [project]);

  if (!project) {
    return <NotFound />;
  }

  const canonicalUrl = `https://anstat.co.in/case-studies/${project.slug}`;
  const relatedProjects = caseStudies
    .filter((p) => p.slug !== project.slug)
    .slice(0, 3);

  const schemaGraph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${canonicalUrl}#article`,
        "headline": project.title,
        "description": project.overview,
        "url": canonicalUrl,
        "image": `https://anstat.co.in${project.image}`,
        "author": {
          "@type": "Organization",
          "@id": "https://anstat.co.in/#organization",
          "name": "ANSTAT",
          "url": "https://anstat.co.in",
        },
        "publisher": {
          "@type": "Organization",
          "@id": "https://anstat.co.in/#organization",
          "name": "ANSTAT",
          "url": "https://anstat.co.in",
        },
        "about": {
          "@type": "Organization",
          "name": project.client,
          ...(project.website ? { "url": project.website } : {}),
        },
        "mainEntityOfPage": {
          "@type": "WebPage",
          "@id": canonicalUrl,
        },
      },
      {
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
          {
            "@type": "ListItem",
            "position": 3,
            "name": project.shortTitle || project.client,
            "item": canonicalUrl,
          },
        ],
      },
    ],
  };

  return (
    <div className="bg-white min-h-screen text-[#435149]">
      <Helmet>
        <title>{project.title} | Case Study | ANSTAT</title>
        <meta name="description" content={project.overview} />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:title" content={`${project.title} | ANSTAT`} />
        <meta property="og:description" content={project.overview} />
        <meta property="og:image" content={`https://anstat.co.in${project.image}`} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={`${project.title} | ANSTAT`} />
        <meta name="twitter:description" content={project.overview} />
        <meta name="twitter:image" content={`https://anstat.co.in${project.image}`} />
        <script type="application/ld+json">{JSON.stringify(schemaGraph)}</script>
      </Helmet>

      <Navbar />

      <main className="pt-28 pb-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          <Breadcrumbs
            items={[
              { label: "Home", to: "/" },
              { label: "Our Work", to: "/case-studies" },
              { label: project.shortTitle || project.client },
            ]}
          />

          {/* Case Study Header */}
          <header className="mb-12">
            <div className="flex flex-wrap items-center gap-2.5 mb-4">
              <span
                className={`text-xs font-bold uppercase tracking-wider px-3.5 py-1 rounded-full border ${
                  project.isStrategicPartnership
                    ? "bg-[#18372A] text-white border-[#18372A]"
                    : "bg-[#E8F3EB] text-[#16804A] border-[#C4DFC9]"
                }`}
              >
                {project.partnershipBadge || project.category}
              </span>
              <span className="text-xs font-semibold text-[#18372A] bg-[#F4F7F4] border border-[#E1E9E2] px-3 py-1 rounded-full">
                {project.divisionBadge}
              </span>
              <span className="text-xs font-medium text-[#68766E]">
                {project.sector}
              </span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold text-[#18372A] tracking-tight leading-tight mb-5">
              {project.title}
            </h1>

            <p className="text-lg sm:text-xl text-[#435149] leading-relaxed mb-6">
              {project.overview}
            </p>

            {project.isStrategicPartnership && (
              <div className="bg-[#F4F7F4] border-l-4 border-[#16804A] rounded-r-2xl p-5 mb-6">
                <p className="text-sm sm:text-base font-semibold text-[#18372A] m-0">
                  Official Positioning: ANSTAT is the Official Consulting &amp; Automation Partner for Mapo Spatial, supporting business consulting, operational improvement, automation, engineering implementation, and business process optimization.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/contact"
                onClick={() =>
                  trackPrimaryCtaClick(
                    `case_study_${project.slug}_hero`,
                    "Discuss a Similar Project"
                  )
                }
                className="btn-primary text-sm py-3 px-6"
              >
                Discuss a Similar Project
              </Link>
              {project.website && (
                <a
                  href={project.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary text-sm py-3 px-6"
                >
                  <span>Visit {project.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}</span>
                  <svg className="w-4 h-4 ml-1" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z" />
                    <path d="M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z" />
                  </svg>
                </a>
              )}
            </div>
          </header>

          {/* Visual Showcase */}
          <div
            className={`rounded-3xl border border-[#E1E9E2] overflow-hidden mb-14 ${
              project.imageMode === "logo-stage"
                ? "bg-white py-12 px-8 flex flex-col items-center justify-center relative"
                : "bg-[#F4F7F4] aspect-[16/9]"
            }`}
          >
            {project.imageMode === "logo-stage" ? (
              <>
                <img
                  src={project.image}
                  alt={`${project.client} official brand identity`}
                  width="513"
                  height="213"
                  className="max-h-44 w-auto object-contain"
                />
                <span className="mt-5 text-xs font-semibold uppercase tracking-widest text-[#68766E]">
                  Official Consulting &amp; Automation Partnership
                </span>
              </>
            ) : (
              <img
                src={project.image}
                alt={`${project.title} visual showcase`}
                width="1200"
                height="630"
                className="w-full h-full object-cover"
              />
            )}
          </div>

          {/* Structured Case Study Content */}
          <div className="space-y-12">
            {/* Business Context */}
            <section className="bg-[#F4F7F4]/70 border border-[#E1E9E2] rounded-2xl p-7 sm:p-8">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#16804A] mb-2">
                01. Business Context
              </h2>
              <p className="text-base text-[#18372A] leading-relaxed">
                {project.clientContext}
              </p>
            </section>

            {/* Operational Challenge & Objectives */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-[#E1E9E2] rounded-2xl p-7">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#18372A] mb-3">
                  02. Operational Challenge
                </h2>
                <p className="text-sm sm:text-base text-[#435149] leading-relaxed">
                  {project.challenge}
                </p>
              </div>

              <div className="bg-white border border-[#E1E9E2] rounded-2xl p-7">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#18372A] mb-3">
                  03. Engagement Objectives
                </h2>
                <ul className="space-y-2.5 text-sm text-[#435149]">
                  {project.objectives.map((obj) => (
                    <li key={obj} className="flex items-start">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#16804A] mt-2 mr-2.5 flex-shrink-0" />
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            {/* Optional Approach Pillars (Mapo Spatial) */}
            {project.approach && (
              <section>
                <h2 className="text-2xl font-bold text-[#18372A] mb-6">
                  Partnership Pillars &amp; Operating Intersection
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {project.approach.map((item) => (
                    <div
                      key={item.pillar}
                      className="bg-[#F4F7F4] border border-[#E1E9E2] rounded-2xl p-6"
                    >
                      <h3 className="text-base font-bold text-[#16804A] mb-2">
                        {item.pillar}
                      </h3>
                      <p className="text-sm text-[#435149] leading-relaxed">
                        {item.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Optional Workflow Steps (Scoopful) */}
            {project.workflowSteps && (
              <section>
                <h2 className="text-2xl font-bold text-[#18372A] mb-6">
                  Sales &amp; Outreach Automation Workflow
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {project.workflowSteps.map((ws) => (
                    <div
                      key={ws.step}
                      className="bg-[#F4F7F4] border border-[#E1E9E2] rounded-2xl p-6"
                    >
                      <div className="text-xs font-bold text-[#16804A] uppercase tracking-wider mb-1">
                        Stage {ws.step}
                      </div>
                      <h3 className="text-base font-bold text-[#18372A] mb-2">
                        {ws.label}
                      </h3>
                      <p className="text-sm text-[#435149] leading-relaxed">
                        {ws.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Systems & Processes Implemented */}
            <section className="bg-white border border-[#E1E9E2] rounded-2xl p-7 sm:p-8">
              <h2 className="text-xl sm:text-2xl font-bold text-[#18372A] mb-3">
                Approach, Systems &amp; Processes Implemented
              </h2>
              <p className="text-sm sm:text-base text-[#435149] leading-relaxed mb-6">
                {project.solutionArchitecture}
              </p>
              <ul className="space-y-2.5 text-sm text-[#18372A] mb-6">
                {project.scope.map((item) => (
                  <li key={item} className="flex items-start">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#16804A] mt-2 mr-2.5 flex-shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-5 border-t border-[#E1E9E2] flex flex-wrap gap-2">
                {project.technologies.map((tech) => (
                  <span
                    key={tech}
                    className="text-xs font-semibold text-[#18372A] bg-[#F4F7F4] px-3 py-1 rounded-md border border-[#E1E9E2]"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </section>

            {/* Business Value */}
            <section className="bg-[#E8F3EB] border border-[#C4DFC9] rounded-2xl p-7 sm:p-8">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#16804A] mb-2">
                Business Value &amp; Outcome
              </h2>
              <p className="text-base sm:text-lg font-semibold text-[#18372A] leading-relaxed">
                {project.outcome}
              </p>
            </section>
          </div>

          {/* Related Case Studies */}
          <section className="mt-16 pt-12 border-t border-[#E1E9E2]">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl sm:text-2xl font-bold text-[#18372A]">
                More Client Work
              </h2>
              <Link
                to="/case-studies"
                className="text-xs font-bold text-[#16804A] hover:underline"
              >
                View All Case Studies →
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {relatedProjects.map((rel) => (
                <Link
                  key={rel.slug}
                  to={`/case-studies/${rel.slug}`}
                  className="bg-[#F4F7F4]/70 border border-[#E1E9E2] rounded-2xl p-5 hover:border-[#16804A] transition-colors block"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#16804A] block mb-1">
                    {rel.partnershipBadge || rel.divisionBadge}
                  </span>
                  <h3 className="text-base font-bold text-[#18372A] mb-2">
                    {rel.shortTitle || rel.client}
                  </h3>
                  <p className="text-xs text-[#435149] line-clamp-3">
                    {rel.overview}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
