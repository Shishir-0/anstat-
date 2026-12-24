import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Breadcrumbs from "../components/Breadcrumbs";
import { OREN_URL } from "../data/oren";
import { trackOrenMarketplaceClick, trackPrimaryCtaClick } from "../utils/analytics";

const faqs = [
  {
    category: "Services & Scope",
    q: "What services does ANSTAT provide?",
    a: "ANSTAT is an integrated technology, AI automation, and growth solutions company in Bengaluru operating across four divisions: ANSTAT Technology (custom software, web applications, ERP systems, and API integrations), ANSTAT AI (custom AI applications, autonomous agents, RAG knowledge assistants, and workflow automation), ANSTAT Growth & Media (digital marketing strategy, performance advertising, commercial videography, SEO, and conversion optimization), and ANSTAT Business Solutions (business consulting, operational process optimization, and sales/outreach automation). ANSTAT also builds OREN, an AI skills marketplace.",
  },
  {
    category: "AI & Automation",
    q: "Does ANSTAT build custom AI agents?",
    a: "Yes. ANSTAT AI designs and deploys custom autonomous AI agents engineered with deterministic state machines, explicit tool schemas, human-in-the-loop review checkpoints, and private cloud data isolation. Agents are built for structured business workflows such as document triage, inquiry qualification, internal knowledge retrieval, and multi-step operational coordination.",
  },
  {
    category: "AI & Automation",
    q: "Does ANSTAT provide business automation?",
    a: "Yes. Business process and workflow automation is a core practice across ANSTAT Business Solutions and ANSTAT AI. For example, ANSTAT automated sales and outreach operations for Scoopful and serves as the Official Consulting & Automation Partner for Mapo Spatial—connecting operational consulting, process optimization, and engineering implementation.",
  },
  {
    category: "Technology & Engineering",
    q: "Can ANSTAT develop custom enterprise software?",
    a: "Yes. ANSTAT Technology engineers custom enterprise software, internal operational portals, custom ERP modules, role-based dashboards, and secure API integrations using modern stacks such as React, Next.js, TypeScript, Node.js, Python, and PostgreSQL, with 100% client intellectual property ownership upon delivery.",
  },
  {
    category: "AI & Automation",
    q: "How does ANSTAT approach AI implementation?",
    a: "ANSTAT follows a practical, production-first engineering discipline rather than deploying fragile prompt wrappers. Every engagement starts with a workflow and feasibility audit, implements private data isolation so proprietary data is never used to train public models, enforces deterministic fallback logic and structured evaluation, and pairs human oversight with measurable operational ROI.",
  },
  {
    category: "Getting Started",
    q: "How can a company engage ANSTAT?",
    a: "A company can engage ANSTAT by submitting a brief through the Project Enquiry form on our Contact page (/contact), emailing connect@anstat.co.in, or messaging our engineering desk on WhatsApp (+91 90197 31057). Our Bengaluru team reviews requirements within 24 business hours, conducts a 30-minute discovery call, and delivers an itemized fixed-milestone proposal. Clients may engage a single division or an integrated multi-division partnership.",
  },
  {
    category: "Clients & Experience",
    q: "What industries does ANSTAT work with?",
    a: "ANSTAT works across geospatial and digital engineering services (Official Consulting & Automation Partner for Mapo Spatial), food and beverage brands (sales and outreach automation for Scoopful; commercial media and acquisition for Coastal Catch Co.), software and SaaS studios (Dusk Enterprise), higher education and international admissions (Universal PU College, UK GradLink), lifestyle retail (LVBL), and commercial real estate (NEB Agency).",
  },
  {
    category: "OREN Ecosystem",
    q: "What is OREN Marketplace?",
    a: "OREN (oren.anstat.co.in) is an AI skills marketplace built by ANSTAT. It provides downloadable, transparent specialist skill packages (SKILL.md ZIP archives) across five professional disciplines today—Outreach Intelligence, Precision Web Craft, ATELIER (Graphic Design), STORYFORGE (Content Writing & Scripts), and SEO Intelligence—all available free to download in the Free tier, with Premium and Enterprise tiers previewed as Coming Soon.",
  },
  {
    category: "Marketing & Growth",
    q: "How should a business evaluate a digital marketing agency in Bengaluru?",
    a: "Evaluate agencies on three verifiable signals: empirical commercial outcomes (qualified leads, cost-per-lead, pipeline contribution) rather than vanity impressions; full-funnel capability combining creative video/copy production with technical landing-page engineering; and clean GA4/GTM attribution so you always know which channels produce real enquiries.",
  },
  {
    category: "Marketing & Growth",
    q: "What is the difference between SEO and paid performance advertising?",
    a: "Paid advertising (Meta Ads, Google Search, LinkedIn) generates immediate pipeline velocity and targeted reach, but traffic stops when ad spend pauses. Search Engine Optimization (SEO) builds compounding organic visibility, technical site authority, and inbound enquiries over time. Most growing businesses combine paid campaigns for immediate pipeline with technical and content SEO for sustainable long-term acquisition.",
  },
  {
    category: "Technology & Engineering",
    q: "What tech stack do you use for web and custom software development?",
    a: "We select modern, maintainable technologies without vendor lock-in: React, Vite, Next.js, TypeScript, and Tailwind CSS on the frontend, paired with Node.js, Python (FastAPI/Django), PostgreSQL, Redis, and cloud platforms such as AWS, Google Cloud, and Supabase.",
  },
  {
    category: "Delivery & Process",
    q: "What is the typical project timeline from kickoff to deployment?",
    a: "Targeted web platforms, landing funnels, or focused workflow automations typically ship in 2 to 4 weeks. Full custom enterprise portals, ERP modules, or multi-step AI agent systems generally require 6 to 12 weeks structured into transparent two-week milestone sprints.",
  },
  {
    category: "Delivery & Process",
    q: "How do pricing and project estimates work?",
    a: "ANSTAT operates on transparent fixed-scope milestone commitments rather than opaque hourly billing. Indicative starting scopes include: Digital Marketing & SEO retainers from ₹35,000 / month; Custom Software Development from ₹50,000 / milestone; Applied AI Solutions from ₹75,000 / sprint; Commercial 4K Videography from ₹30,000 / production day; and Business Solutions audits from ₹45,000.",
  },
  {
    category: "Ownership & Maintenance",
    q: "Who owns the code, intellectual property, and media assets?",
    a: "You do. Upon milestone completion, clients retain 100% intellectual property ownership of custom source code, design files, databases, and produced media assets, including full Git repository handover (standard third-party open-source packages remain under their respective permissive licenses).",
  },
];

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState(0);

  const toggleFaq = (index) => {
    setOpenIndex(openIndex === index ? -1 : index);
  };

  return (
    <div className="bg-white min-h-screen text-[#435149]">
      <Helmet>
        <title>Frequently Asked Questions | ANSTAT | AI, Software, Automation &amp; OREN FAQ</title>
        <meta
          name="description"
          content="Direct answers to common questions about ANSTAT's services, custom AI agents, business automation, enterprise software, OREN Marketplace, industries, pricing, and IP ownership."
        />
        <meta
          name="keywords"
          content="ANSTAT FAQ, custom AI agents Bengaluru, business automation company, custom enterprise software, OREN Marketplace, digital marketing agency FAQ Bengaluru"
        />
        <link rel="canonical" href="https://anstat.co.in/faq" />

        {/* Open Graph */}
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://anstat.co.in/faq" />
        <meta property="og:title" content="Frequently Asked Questions | ANSTAT" />
        <meta
          property="og:description"
          content="Direct answers about ANSTAT's custom software, AI agents, business automation, OREN Marketplace, pricing, and IP ownership."
        />
        <meta property="og:image" content="https://anstat.co.in/AnLogo.png" />

        {/* Twitter */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:url" content="https://anstat.co.in/faq" />
        <meta name="twitter:title" content="Frequently Asked Questions | ANSTAT" />
        <meta
          name="twitter:description"
          content="Direct answers about ANSTAT's custom software, AI agents, business automation, OREN Marketplace, pricing, and IP ownership."
        />
        <meta name="twitter:image" content="https://anstat.co.in/AnLogo.png" />

        {/* Structured Data: FAQPage & BreadcrumbList */}
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "@id": "https://anstat.co.in/faq#faqpage",
            "name": "Frequently Asked Questions | ANSTAT",
            "url": "https://anstat.co.in/faq",
            "description":
              "Direct, verifiable answers regarding ANSTAT's services, custom AI agents, business automation, OREN Marketplace, timelines, and IP ownership.",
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
                  "name": "FAQ",
                  "item": "https://anstat.co.in/faq",
                },
              ],
            },
            "mainEntity": faqs.map((f) => ({
              "@type": "Question",
              "name": f.q,
              "acceptedAnswer": {
                "@type": "Answer",
                "text": f.a,
              },
            })),
          })}
        </script>
      </Helmet>

      <Navbar />

      <main className="pt-28 pb-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <Breadcrumbs
            items={[
              { label: "Home", to: "/" },
              { label: "Frequently Asked Questions" },
            ]}
          />

          {/* Header */}
          <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-16">
            <div className="badge-emerald mb-4">Direct Answers</div>
            <h1 className="text-[1.875rem] leading-[1.12] sm:text-5xl lg:text-6xl font-extrabold text-[#18372A] tracking-tight mb-4 sm:mb-6">
              Frequently Asked Questions
            </h1>
            <p className="text-base sm:text-lg text-[#435149] leading-relaxed">
              Clear, direct answers on ANSTAT&apos;s software engineering, AI agents,
              business automation, OREN Marketplace, engagement model, and commercial terms.
            </p>
          </div>

          {/* Accordion List */}
          <div className="space-y-4 mb-16">
            {faqs.map((faq, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div
                  key={faq.q}
                  className="bg-white border border-[#E1E9E2] rounded-2xl overflow-hidden shadow-xs transition-colors hover:border-[#16804A]"
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(idx)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-answer-${idx}`}
                    className="w-full min-h-[56px] text-left p-4 sm:p-7 flex items-center justify-between gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16804A] cursor-pointer touch-manipulation"
                  >
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#16804A] block mb-1">
                        {faq.category}
                      </span>
                      <h2 className="text-base sm:text-lg font-bold text-[#18372A]">
                        {faq.q}
                      </h2>
                    </div>

                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 transition-transform duration-200 ${
                        isOpen
                          ? "bg-[#16804A] text-white rotate-180"
                          : "bg-[#F4F7F4] text-[#18372A]"
                      }`}
                    >
                      <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path
                          fillRule="evenodd"
                          d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </div>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={`faq-answer-${idx}`}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                      >
                        <div className="px-6 pb-6 sm:px-7 sm:pb-7 text-sm sm:text-base text-[#435149] leading-relaxed border-t border-[#E1E9E2]/60 mt-2 pt-4">
                          {faq.a}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>

          {/* Helpful Cross-Links */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-12">
            <Link
              to="/case-studies"
              className="bg-[#F4F7F4]/80 border border-[#E1E9E2] rounded-2xl p-5 hover:border-[#16804A] transition-colors block"
            >
              <div className="text-xs font-bold uppercase tracking-wider text-[#16804A] mb-1">
                Client Proof
              </div>
              <div className="text-sm font-bold text-[#18372A]">
                Explore Mapo Spatial &amp; Scoopful Case Studies →
              </div>
            </Link>

            <Link
              to="/marketplace"
              className="bg-[#F4F7F4]/80 border border-[#E1E9E2] rounded-2xl p-5 hover:border-[#16804A] transition-colors block"
            >
              <div className="text-xs font-bold uppercase tracking-wider text-[#16804A] mb-1">
                AI Skills Product
              </div>
              <div className="text-sm font-bold text-[#18372A]">
                Learn About OREN Marketplace →
              </div>
            </Link>

            <a
              href={OREN_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackOrenMarketplaceClick("faq_crosslink", OREN_URL)}
              className="bg-[#F4F7F4]/80 border border-[#E1E9E2] rounded-2xl p-5 hover:border-[#16804A] transition-colors block"
            >
              <div className="text-xs font-bold uppercase tracking-wider text-[#16804A] mb-1">
                Download Free Skills
              </div>
              <div className="text-sm font-bold text-[#18372A]">
                Visit oren.anstat.co.in ↗
              </div>
            </a>
          </section>

          {/* Consultation Box */}
          <section className="bg-[#F4F7F4] border border-[#E1E9E2] rounded-3xl p-8 sm:p-10 text-center">
            <h2 className="text-2xl font-bold text-[#18372A] mb-3">
              Have a Question Not Listed Here?
            </h2>
            <p className="text-sm sm:text-base text-[#435149] max-w-md mx-auto mb-6">
              Connect directly with our Bengaluru engineering and consulting team for
              objective guidance on feasibility, architecture, or project scope.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to="/contact"
                onClick={() => trackPrimaryCtaClick("faq_bottom", "Start an Enquiry")}
                className="btn-primary text-sm py-3 px-6 shadow-sm w-full sm:w-auto"
              >
                Discuss Your Project
              </Link>
              <a
                href="mailto:connect@anstat.co.in"
                className="btn-secondary text-sm py-3 px-6 w-full sm:w-auto"
              >
                Email: connect@anstat.co.in
              </a>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
