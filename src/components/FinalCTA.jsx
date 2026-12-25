import { motion } from "framer-motion";
import {
  trackPrimaryCtaClick,
  trackEmailClick,
  trackWhatsAppClick,
} from "../utils/analytics";

export default function FinalCTA() {
  const scrollToEnquiry = (e) => {
    trackPrimaryCtaClick("final_cta", "Discuss Your Project");
    const el = document.getElementById("enquiry");
    if (el) {
      e.preventDefault();
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section className="py-24 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-white to-[#F4F7F4] relative overflow-hidden">
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[300px] bg-[#E8F3EB]/80 rounded-full blur-[100px] -z-10 pointer-events-none"
        aria-hidden="true"
      />

      <div className="max-w-4xl mx-auto text-center relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="badge-emerald mb-4"
        >
          Let&apos;s Build Together
        </motion.div>

        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1 }}
          className="text-3xl sm:text-5xl md:text-6xl font-extrabold text-[#18372A] tracking-tight mb-6"
        >
          Have a project in mind?
        </motion.h2>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="text-base sm:text-xl text-[#435149] mb-10 max-w-2xl mx-auto font-normal leading-relaxed"
        >
          Tell us what you are building, automating, or trying to solve.
          Our Bengaluru team will help define a practical, scoped next step.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.3 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4"
        >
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

          <a
            href="https://wa.me/919019731057"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackWhatsAppClick("final_cta_whatsapp")}
            className="btn-secondary w-full max-w-[290px] sm:w-auto sm:max-w-none min-h-[48px] text-sm sm:text-base py-3 px-6 sm:py-3.5 sm:px-8"
          >
            Chat on WhatsApp
          </a>

          <a
            href="mailto:connect@anstat.co.in"
            onClick={() => trackEmailClick("final_cta_email")}
            className="btn-outline w-full sm:w-auto text-base py-3.5 px-6"
          >
            connect@anstat.co.in
          </a>
        </motion.div>
      </div>
    </section>
  );
}
