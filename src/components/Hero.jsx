import { Link } from "react-router-dom";
import {
  trackPrimaryCtaClick,
  trackWhatsAppClick,
  trackEmailClick,
  trackOrenMarketplaceClick,
} from "../utils/analytics";
import { OREN_URL } from "../data/oren";

const divisions = [
  {
    title: "ANSTAT Technology",
    desc: "Custom Software, Web & ERPs",
    to: "/software-development",
  },
  {
    title: "ANSTAT AI",
    desc: "Agents, RAG & Automation",
    to: "/ai-solutions",
  },
  {
    title: "ANSTAT Growth & Media",
    desc: "SEO, Ads & 4K Production",
    to: "/marketing-agency-bengaluru",
  },
  {
    title: "ANSTAT Business Solutions",
    desc: "Consulting & Process Ops",
    to: "/business-solutions",
  },
];

const trustedEntities = [
  { label: "Mapo Spatial", tag: "Official Consulting & Automation Partner", to: "/case-studies/mapo-spatial" },
  { label: "Scoopful", tag: "Sales & Outreach Automation", to: "/case-studies/scoopful" },
  { label: "Dusk Enterprise", tag: "Software Studio Platform", to: "/case-studies/dusk-enterprise" },
  { label: "Universal PU College", tag: "Admissions Portal", to: "/case-studies/universal-pu-college" },
  { label: "UK GradLink", tag: "Document Workflow", to: "/case-studies/uk-gradlink" },
  { label: "LVBL", tag: "Digital Commerce", to: "/case-studies/lvbl" },
];

export default function Hero() {
  const scrollToEnquiry = (e) => {
    e.preventDefault();
    trackPrimaryCtaClick("hero_primary_cta", "Discuss Your Project");
    const el = document.getElementById("enquiry");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section className="relative pt-24 pb-14 sm:pt-32 md:pt-36 md:pb-24 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-[#F4F7F4]/70 via-white to-white overflow-hidden">
      {/* Subtle ambient emerald background accent */}
      <div
        className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-[#E8F3EB]/60 rounded-full blur-[100px] -z-10 pointer-events-none"
        aria-hidden="true"
      />

      <div className="max-w-5xl mx-auto text-center relative z-10">
        {/* Eyebrow */}
        <div className="mb-6 inline-flex items-center gap-2 bg-[#E8F3EB] border border-[#C4DFC9] px-4 py-1.5 rounded-full">
          <span className="w-2 h-2 rounded-full bg-[#16804A] animate-pulse" aria-hidden="true" />
          <span className="text-[#16804A] text-[11px] sm:text-xs font-bold tracking-[0.16em] uppercase">
            Bengaluru &bull; Software, AI Automation &amp; Business Growth
          </span>
        </div>

        {/* Headline (Critical LCP Element) */}
        <h1 className="text-[1.875rem] leading-[1.12] sm:text-5xl md:text-6xl font-extrabold text-[#18372A] tracking-tight mb-4 sm:mb-6">
          Engineering, Automation &amp; Growth{" "}
          <span className="text-[#16804A]">Built for Real Operations.</span>
        </h1>

        {/* Clear Value Proposition */}
        <p className="text-sm sm:text-xl text-[#435149] max-w-3xl mx-auto mb-6 sm:mb-8 font-normal leading-relaxed">
          ANSTAT helps growing businesses and engineering teams eliminate manual
          bottlenecks, build custom software and AI workflows, and convert demand
          into measurable enquiries—under one principal-led team with 100% client
          IP ownership.
        </p>

        {/* Primary & Secondary Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-3.5 mb-6">
          <a
            href="#enquiry"
            onClick={scrollToEnquiry}
            className="btn-primary w-full max-w-[290px] sm:w-auto sm:max-w-none min-h-[48px] text-sm sm:text-base py-3 px-6 sm:py-3.5 sm:px-8 shadow-md"
          >
            <span>Discuss Your Project</span>
            <svg className="w-4 h-4 ml-1" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path
                fillRule="evenodd"
                d="M5 10a.75.75 0 01.75-.75h8.638L11.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 11-1.04-1.08l3.158-2.96H5.75A.75.75 0 015 10z"
                clipRule="evenodd"
              />
            </svg>
          </a>

          <Link
            to="/case-studies"
            className="btn-secondary w-full max-w-[290px] sm:w-auto sm:max-w-none min-h-[48px] text-sm sm:text-base py-3 px-6 sm:py-3.5 sm:px-8"
          >
            Explore Our Work
          </Link>
        </div>

        {/* Low-Friction Direct Channels + OREN Link */}
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-x-5 sm:gap-y-2 text-xs font-semibold text-[#68766E] mb-10 sm:mb-12">
          <a
            href="https://wa.me/919019731057"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackWhatsAppClick("hero_direct_whatsapp")}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full bg-white border border-[#E1E9E2] sm:border-transparent sm:bg-transparent text-[#18372A] hover:text-[#16804A] transition-colors"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#25D366]" aria-hidden="true" />
            <span>WhatsApp Desk</span>
          </a>
          <span className="hidden sm:inline text-[#E1E9E2]" aria-hidden="true">&bull;</span>
          <a
            href="mailto:connect@anstat.co.in"
            onClick={() => trackEmailClick("hero_direct_email")}
            className="inline-flex items-center min-h-[44px] px-3 rounded-full bg-white border border-[#E1E9E2] sm:border-transparent sm:bg-transparent text-[#18372A] hover:text-[#16804A] transition-colors"
          >
            connect@anstat.co.in
          </a>
          <span className="hidden sm:inline text-[#E1E9E2]" aria-hidden="true">&bull;</span>
          <a
            href={OREN_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackOrenMarketplaceClick("hero_direct_oren", OREN_URL)}
            className="inline-flex items-center min-h-[44px] px-3 rounded-full bg-[#E8F3EB]/70 sm:bg-transparent text-[#16804A] hover:underline font-bold"
          >
            OREN AI Skills Marketplace ↗
          </a>
        </div>

        {/* Clickable Four Division Cards */}
        <div className="pt-8 border-t border-[#E1E9E2] mb-10">
          <p className="text-xs uppercase tracking-widest font-semibold text-[#68766E] mb-4">
            Four Coordinated Divisions — Explore Solutions
          </p>
          <div className="grid grid-cols-1 min-[375px]:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 max-w-4xl mx-auto">
            {divisions.map((div) => (
              <Link
                key={div.title}
                to={div.to}
                className="bg-white/90 backdrop-blur-sm border border-[#E1E9E2] rounded-xl p-3.5 min-h-[56px] text-left shadow-xs hover:border-[#16804A] hover:bg-[#F4F7F4]/60 transition-all group block"
              >
                <div className="text-xs font-bold text-[#18372A] group-hover:text-[#16804A] transition-colors flex items-center justify-between gap-1">
                  <span>{div.title}</span>
                  <span aria-hidden="true" className="text-[#16804A] opacity-70 group-hover:opacity-100">→</span>
                </div>
                <div className="text-[11px] text-[#68766E] mt-0.5">{div.desc}</div>
              </Link>
            ))}
          </div>
        </div>

        {/* Verified Partnerships & Client Proof Strip */}
        <div className="bg-[#F4F7F4]/80 border border-[#E1E9E2] rounded-2xl p-4 sm:p-5 max-w-5xl mx-auto">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#68766E] mb-3">
            Verified Partnerships &amp; Client Engagements
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
            {trustedEntities.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className="bg-white border border-[#E1E9E2] hover:border-[#16804A] rounded-xl px-3.5 py-2.5 min-h-[44px] text-left transition-colors inline-flex flex-wrap items-center gap-2 max-w-full"
              >
                <span className="text-xs font-bold text-[#18372A]">{item.label}</span>
                <span className="text-[10px] font-semibold text-[#16804A] bg-[#E8F3EB] px-2 py-0.5 rounded-full">
                  {item.tag}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
