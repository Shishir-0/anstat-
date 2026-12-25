import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Breadcrumbs from "../components/Breadcrumbs";
import { articles } from "../data/articles";
import { trackPrimaryCtaClick } from "../utils/analytics";

export default function ResearchHub() {
  const canonicalUrl = "https://anstat.co.in/research";

  const schemaGraph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${canonicalUrl}#webpage`,
        "url": canonicalUrl,
        "name": "ANSTAT Research, Architecture & Engineering Insights",
        "description":
          "Technical papers and practical engineering guides from ANSTAT covering AI architecture, sales and outreach automation, custom AI agents, and software strategy.",
        "isPartOf": {
          "@type": "WebSite",
          "@id": "https://anstat.co.in/#website",
          "name": "ANSTAT",
          "url": "https://anstat.co.in",
        },
        "breadcrumb": {
          "@type": "BreadcrumbList",
          "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://anstat.co.in/" },
            { "@type": "ListItem", "position": 2, "name": "Research", "item": canonicalUrl },
          ],
        },
      },
    ],
  };

  return (
    <div className="bg-white min-h-screen text-[#435149]">
      <Helmet>
        <title>Research &amp; Engineering Insights | AI, Automation &amp; Software | ANSTAT</title>
        <meta
          name="description"
          content="Explore ANSTAT's technical research and practical guides on scalable AI architecture, sales and outreach automation, custom AI agents, and software engineering strategy."
        />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:title" content="Research & Engineering Insights | ANSTAT" />
        <meta
          property="og:description"
          content="Practical engineering papers and guides on AI systems, workflow automation, and custom software architecture."
        />
        <meta property="og:image" content="https://anstat.co.in/AnLogo.png" />
        <script type="application/ld+json">{JSON.stringify(schemaGraph)}</script>
      </Helmet>

      <Navbar />

      <main className="pt-24 sm:pt-28 pb-20 sm:pb-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          <Breadcrumbs
            items={[
              { label: "Home", to: "/" },
              { label: "Research & Insights" },
            ]}
          />

          <header className="text-center max-w-3xl mx-auto mb-10 sm:mb-16">
            <div className="badge-emerald mb-4">ANSTAT R&amp;D &amp; Field Notes</div>
            <h1 className="text-[1.875rem] leading-[1.12] sm:text-5xl lg:text-6xl font-extrabold text-[#18372A] tracking-tight mb-4 sm:mb-5">
              Research &amp; Engineering Insights
            </h1>
            <p className="text-base sm:text-lg text-[#435149] leading-relaxed">
              Practical architectural blueprints and operational frameworks on AI
              implementation, workflow automation, sales operations, and custom software.
            </p>
          </header>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-16">
            {articles.map((article) => (
              <article
                key={article.slug}
                className="bg-white border border-[#E1E9E2] rounded-3xl p-7 sm:p-8 shadow-xs hover:border-[#16804A] transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <span className="badge-emerald text-[11px]">
                      {article.badge}
                    </span>
                    <span className="text-xs font-semibold text-[#68766E]">
                      {article.readTime}
                    </span>
                  </div>

                  <div className="text-xs font-bold uppercase tracking-wider text-[#68766E] mb-2">
                    {article.category}
                  </div>

                  <h2 className="text-xl sm:text-2xl font-bold text-[#18372A] mb-3 leading-snug">
                    <Link
                      to={`/research/${article.slug}`}
                      className="hover:text-[#16804A] transition-colors"
                    >
                      {article.title}
                    </Link>
                  </h2>

                  <p className="text-sm text-[#435149] leading-relaxed mb-6">
                    {article.summary}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#E1E9E2] flex items-center justify-between gap-3">
                  <Link
                    to={`/research/${article.slug}`}
                    className="text-xs font-bold text-[#16804A] hover:underline inline-flex items-center"
                  >
                    <span>Read Full Article</span>
                    <svg className="w-3.5 h-3.5 ml-1" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path
                        fillRule="evenodd"
                        d="M3 10a.75.75 0 01.75-.75h10.638L10.23 5.29a.75.75 0 111.04-1.08l5.5 5.25a.75.75 0 010 1.08l-5.5 5.25a.75.75 0 11-1.04-1.08l4.158-3.96H3.75A.75.75 0 013 10z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </Link>
                  <span className="text-[11px] text-[#68766E]">{article.datePublished}</span>
                </div>
              </article>
            ))}
          </div>

          <section className="bg-[#F4F7F4] border border-[#E1E9E2] rounded-3xl p-8 sm:p-10 text-center">
            <h2 className="text-2xl font-bold text-[#18372A] mb-3">
              Want to Apply These Systems in Your Business?
            </h2>
            <p className="text-sm sm:text-base text-[#435149] max-w-xl mx-auto mb-6">
              Speak directly with ANSTAT&apos;s Bengaluru engineering and consulting team
              about custom software, AI agents, or workflow automation.
            </p>
            <Link
              to="/contact"
              onClick={() => trackPrimaryCtaClick("research_hub_cta", "Discuss Your Project")}
              className="btn-primary w-full max-w-[290px] sm:w-auto sm:max-w-none min-h-[48px] text-sm sm:text-base py-3 px-6 sm:py-3.5 sm:px-7"
            >
              Discuss Your Project
            </Link>
          </section>
        </div>
      </main>
    </div>
  );
}
