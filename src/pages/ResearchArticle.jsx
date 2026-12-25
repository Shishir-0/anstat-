import { useParams, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import Navbar from "../components/Navbar";
import Breadcrumbs from "../components/Breadcrumbs";
import { getArticleBySlug } from "../data/articles";
import { trackPrimaryCtaClick } from "../utils/analytics";
import NotFound from "./NotFound";

export default function ResearchArticle() {
  const { slug } = useParams();
  const article = getArticleBySlug(slug);

  if (!article || !article.sections) {
    return <NotFound />;
  }

  const canonicalUrl = `https://anstat.co.in/research/${article.slug}`;

  const schemaGraph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TechArticle",
        "@id": `${canonicalUrl}#article`,
        "headline": article.title,
        "description": article.summary,
        "url": canonicalUrl,
        "datePublished": article.datePublished,
        "dateModified": article.datePublished,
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
      },
      {
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://anstat.co.in/" },
          { "@type": "ListItem", "position": 2, "name": "Research", "item": "https://anstat.co.in/research" },
          { "@type": "ListItem", "position": 3, "name": article.title, "item": canonicalUrl },
        ],
      },
    ],
  };

  return (
    <div className="bg-white min-h-screen text-[#435149]">
      <Helmet>
        <title>{article.title} | ANSTAT Research</title>
        <meta name="description" content={article.summary} />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:title" content={`${article.title} | ANSTAT`} />
        <meta property="og:description" content={article.summary} />
        <meta property="og:image" content="https://anstat.co.in/AnLogo.png" />
        <script type="application/ld+json">{JSON.stringify(schemaGraph)}</script>
      </Helmet>

      <Navbar />

      <main className="pt-28 pb-24 px-4 sm:px-6 lg:px-8">
        <article className="max-w-4xl mx-auto">
          <Breadcrumbs
            items={[
              { label: "Home", to: "/" },
              { label: "Research", to: "/research" },
              { label: article.title },
            ]}
          />

          <header className="mb-12 pb-10 border-b border-[#E1E9E2]">
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <span className="badge-emerald text-[11px]">{article.badge}</span>
              <span className="text-xs font-semibold text-[#68766E]">
                {article.category} &bull; {article.readTime} &bull; {article.datePublished}
              </span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold text-[#18372A] tracking-tight leading-tight mb-5">
              {article.title}
            </h1>

            <p className="text-lg text-[#435149] leading-relaxed mb-6">
              {article.summary}
            </p>

            {/* Answer-first AEO summary block */}
            <blockquote className="bg-[#F4F7F4] border-l-4 border-[#16804A] rounded-r-2xl p-5">
              <p className="text-sm sm:text-base font-medium text-[#18372A] leading-relaxed m-0">
                {article.directAnswer}
              </p>
            </blockquote>
          </header>

          <div className="space-y-10 text-base leading-relaxed">
            {article.sections.map((sec) => (
              <section key={sec.heading}>
                <h2 className="text-2xl font-bold text-[#18372A] mb-4">
                  {sec.heading}
                </h2>
                <div className="space-y-4">
                  {sec.paragraphs.map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                </div>
                {sec.bullets && (
                  <ul className="mt-4 space-y-2.5 bg-[#F4F7F4]/70 border border-[#E1E9E2] rounded-2xl p-6">
                    {sec.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2.5 text-sm sm:text-base text-[#18372A]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#16804A] mt-2 flex-shrink-0" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          {/* Contextual Internal Links */}
          <section className="mt-14 pt-8 border-t border-[#E1E9E2]">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#68766E] mb-4">
              Related Capabilities &amp; Case Studies
            </h2>
            <div className="flex flex-wrap gap-3 mb-10">
              {article.relatedLinks.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className="bg-[#F4F7F4] hover:bg-[#E8F3EB] border border-[#E1E9E2] hover:border-[#16804A] text-xs sm:text-sm font-bold text-[#18372A] px-4 py-2 rounded-xl transition-colors"
                >
                  {link.label} →
                </Link>
              ))}
            </div>

            <div className="bg-[#18372A] text-white rounded-3xl p-8 text-center">
              <h2 className="text-2xl font-bold text-white mb-3">
                Ready to Implement This Architecture?
              </h2>
              <p className="text-sm text-gray-200 max-w-lg mx-auto mb-6">
                Discuss your requirements directly with ANSTAT&apos;s Bengaluru engineering
                and consulting team.
              </p>
              <Link
                to="/contact"
                onClick={() =>
                  trackPrimaryCtaClick(`article_${article.slug}_cta`, "Discuss Your Project")
                }
                className="btn-primary w-full max-w-[290px] sm:w-auto sm:max-w-none min-h-[48px] text-sm sm:text-base py-3 px-6 sm:py-3.5 sm:px-7"
              >
                Discuss Your Project
              </Link>
            </div>
          </section>
        </article>
      </main>
    </div>
  );
}
