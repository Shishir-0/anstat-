import { useState, useRef } from "react";
import { motion } from "framer-motion";
import {
  trackFormStart,
  trackFormSubmit,
  trackGenerateLead,
  trackWhatsAppClick,
  trackEmailClick,
  trackPhoneClick,
} from "../utils/analytics";

export default function EnquiryForm() {
  const [formData, setFormData] = useState({
    name: "",
    company: "",
    email: "",
    phone: "",
    division: "ANSTAT AI & Automation",
    timeline: "1 - 3 Months",
    budget: "To Be Scoped",
    description: "",
    website_url: "", // Honeypot field for spam protection
  });

  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showOptionalScope, setShowOptionalScope] = useState(false);
  const [referenceId, setReferenceId] = useState("");
  const [submissionStatus, setSubmissionStatus] = useState("idle"); // 'idle' | 'network_success' | 'fallback_ready'

  const hasStartedRef = useRef(false);
  const mountedAtRef = useRef(Date.now());

  const handleFirstInteraction = () => {
    if (!hasStartedRef.current) {
      hasStartedRef.current = true;
      trackFormStart("project_enquiry_form");
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.name.trim()) {
      newErrors.name = "Please provide your full name.";
    }
    if (!formData.email.trim()) {
      newErrors.email = "Please provide your business email.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = "Please provide a valid email address.";
    }
    if (!formData.description.trim()) {
      newErrors.description = "Please briefly describe your project or objectives.";
    } else if (formData.description.trim().length < 15) {
      newErrors.description =
        "Please provide at least 15 characters describing what you want to solve.";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e) => {
    handleFirstInteraction();
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const emailSubject = `Project Enquiry: ${formData.division} - ${
    formData.company || formData.name
  }`;
  const emailBody = `Name: ${formData.name}
Company: ${formData.company || "N/A"}
Email: ${formData.email}
Phone: ${formData.phone || "N/A"}
Area of Interest: ${formData.division}
Timeline: ${formData.timeline}
Budget: ${formData.budget}

Project Description:
${formData.description}`;

  const mailtoUrl = `mailto:connect@anstat.co.in?subject=${encodeURIComponent(
    emailSubject
  )}&body=${encodeURIComponent(emailBody)}`;

  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=connect@anstat.co.in&su=${encodeURIComponent(
    emailSubject
  )}&body=${encodeURIComponent(emailBody)}`;

  const whatsappText = `Hello ANSTAT team, I would like to discuss a project:\n\n*Name:* ${
    formData.name
  }\n*Company:* ${formData.company || "N/A"}\n*Interest:* ${
    formData.division
  }\n*Timeline:* ${formData.timeline}\n*Budget:* ${
    formData.budget
  }\n*Project Details:* ${formData.description}`;

  const whatsappUrl = `https://wa.me/919019731057?text=${encodeURIComponent(
    whatsappText
  )}`;

  const handleCopySummary = () => {
    const textToCopy = `To: connect@anstat.co.in\nSubject: ${emailSubject}\n\n${emailBody}`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    // Client-side spam checks (honeypot & minimum human dwell time)
    if (formData.website_url.trim() !== "") {
      return;
    }
    if (Date.now() - mountedAtRef.current < 1200) {
      setErrors({
        description: "Please review your enquiry details before submitting.",
      });
      return;
    }

    trackFormSubmit({
      division: formData.division,
      timeline: formData.timeline,
      budget: formData.budget,
    });

    setIsSubmitting(true);
    const endpoint = import.meta.env.VITE_CONTACT_FORM_ENDPOINT || "/api/enquiry.php";

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          name: formData.name.trim(),
          company: formData.company.trim(),
          email: formData.email.trim(),
          phone: formData.phone.trim(),
          division: formData.division,
          timeline: formData.timeline,
          budget: formData.budget,
          description: formData.description.trim(),
          website_url: formData.website_url,
          sourcePage: typeof window !== "undefined" ? window.location.pathname : "/",
        }),
      });

      const contentType = response.headers.get("content-type") || "";
      if (response.ok && contentType.includes("application/json")) {
        const result = await response.json();
        if (result && result.ok === true) {
          // Verified server delivery: only now fire generate_lead
          trackGenerateLead({
            division: formData.division,
            method: result.method || "server_relay",
          });
          setReferenceId(result.referenceId || "");
          setSubmissionStatus("network_success");
          setSubmitted(true);
          setIsSubmitting(false);
          return;
        }
      }
    } catch {
      // Fall through to honest direct dispatch fallback without firing fake generate_lead
    }

    setSubmissionStatus("fallback_ready");
    setSubmitted(true);
    setIsSubmitting(false);
  };

  return (
    <section
      id="enquiry"
      className="py-24 px-4 sm:px-6 lg:px-8 bg-white border-t border-[#E1E9E2]"
    >
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-10">
          <div className="badge-emerald mb-3">Project Enquiries</div>
          <h2 className="text-3xl sm:text-5xl font-extrabold text-[#18372A] tracking-tight mb-4">
            Discuss Your Project
          </h2>
          <p className="text-base sm:text-lg text-[#435149] max-w-2xl mx-auto">
            Share what you are building, automating, or improving. Our Bengaluru
            engineering and consulting team reviews every brief and responds within
            24 business hours.
          </p>
        </div>

        {/* Fast Direct Options Bar above form to reduce friction */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8">
          <a
            href="https://wa.me/919019731057"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackWhatsAppClick("enquiry_top_bar")}
            className="bg-[#F4F7F4] hover:bg-[#E8F3EB] border border-[#E1E9E2] hover:border-[#16804A] rounded-2xl px-4 py-3 flex items-center justify-between transition-colors"
          >
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#16804A]">
                Fastest Chat
              </div>
              <div className="text-xs sm:text-sm font-bold text-[#18372A]">
                WhatsApp Engineering Desk
              </div>
            </div>
            <span className="text-[#16804A] font-bold text-sm" aria-hidden="true">↗</span>
          </a>

          <a
            href="mailto:connect@anstat.co.in"
            onClick={() => trackEmailClick("enquiry_top_bar")}
            className="bg-[#F4F7F4] hover:bg-[#E8F3EB] border border-[#E1E9E2] hover:border-[#16804A] rounded-2xl px-4 py-3 flex items-center justify-between transition-colors"
          >
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#16804A]">
                Direct Email
              </div>
              <div className="text-xs sm:text-sm font-bold text-[#18372A]">
                connect@anstat.co.in
              </div>
            </div>
            <span className="text-[#16804A] font-bold text-sm" aria-hidden="true">→</span>
          </a>

          <a
            href="tel:+919019731057"
            onClick={() => trackPhoneClick("enquiry_top_bar")}
            className="bg-[#F4F7F4] hover:bg-[#E8F3EB] border border-[#E1E9E2] hover:border-[#16804A] rounded-2xl px-4 py-3 flex items-center justify-between transition-colors"
          >
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#16804A]">
                Mon–Fri · 9am–6pm IST
              </div>
              <div className="text-xs sm:text-sm font-bold text-[#18372A]">
                +91 90197 31057
              </div>
            </div>
            <span className="text-[#16804A] font-bold text-sm" aria-hidden="true">→</span>
          </a>
        </div>

        <div className="bg-[#F4F7F4]/70 border border-[#E1E9E2] rounded-3xl p-6 sm:p-10 md:p-12 shadow-xs">
          {submitted ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-4"
              role="status"
              aria-live="polite"
            >
              <div className="w-16 h-16 bg-[#E8F3EB] text-[#16804A] border border-[#C4DFC9] rounded-2xl flex items-center justify-center mx-auto mb-6">
                <svg className="w-8 h-8" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>

              <h3 className="text-2xl sm:text-3xl font-bold text-[#18372A] mb-3">
                {submissionStatus === "network_success"
                  ? "Enquiry Delivered Successfully"
                  : "Send Your Prepared Project Brief"}
              </h3>

              <p className="text-sm sm:text-base text-[#435149] max-w-lg mx-auto mb-6">
                {submissionStatus === "network_success" ? (
                  <>
                    Thank you, <strong>{formData.name}</strong>. Your project brief{" "}
                    {referenceId ? `(Ref: ${referenceId}) ` : ""}has been delivered to{" "}
                    <strong>connect@anstat.co.in</strong>. Our engineering leads will review
                    your scope and reply within 24 business hours.
                  </>
                ) : (
                  <>
                    Your project brief is formatted and ready below. Please send it directly via{" "}
                    <strong>Open in Web Gmail</strong>, <strong>Chat on WhatsApp</strong>, or{" "}
                    <strong>Dispatch via Email App</strong> so our team receives it immediately.
                  </>
                )}
              </p>

              {/* Summary Card */}
              <div className="bg-white border border-[#E1E9E2] rounded-2xl p-5 mb-8 max-w-xl mx-auto text-left shadow-xs text-xs sm:text-sm space-y-2">
                <div className="flex justify-between border-b border-[#E1E9E2] pb-2 font-medium">
                  <span className="text-[#68766E]">Recipient Desk:</span>
                  <span className="font-bold text-[#16804A]">connect@anstat.co.in</span>
                </div>
                <div className="flex justify-between border-b border-[#E1E9E2] pb-2 font-medium gap-4">
                  <span className="text-[#68766E]">Subject:</span>
                  <span className="font-semibold text-[#18372A] text-right truncate max-w-[300px]">
                    {emailSubject}
                  </span>
                </div>
                <div className="flex justify-between text-[#435149] pt-1">
                  <span className="text-[#68766E]">Focus Area:</span>
                  <span>{formData.division}</span>
                </div>
                <div className="flex justify-between text-[#435149]">
                  <span className="text-[#68766E]">Timeline / Budget:</span>
                  <span>
                    {formData.timeline} &bull; {formData.budget}
                  </span>
                </div>
              </div>

              {/* Multi-channel dispatch buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 mb-6 max-w-xl mx-auto">
                <a
                  href={gmailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEmailClick("enquiry_confirmation_web_gmail")}
                  className="btn-primary w-full sm:w-auto text-sm py-3.5 px-6 shadow-sm flex items-center justify-center gap-2"
                >
                  <span>Open in Web Gmail</span>
                </a>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackWhatsAppClick("enquiry_confirmation_whatsapp")}
                  className="btn-secondary w-full sm:w-auto text-sm py-3.5 px-6 border-[#C4DFC9] bg-white hover:bg-[#E8F3EB] text-[#18372A] flex items-center justify-center gap-2"
                >
                  <span>Send via WhatsApp</span>
                </a>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 mb-8">
                <a
                  href={mailtoUrl}
                  onClick={() => trackEmailClick("enquiry_confirmation_mailto")}
                  className="px-4 py-2 bg-white border border-[#E1E9E2] text-[#18372A] hover:bg-[#F4F7F4] font-semibold rounded-xl text-xs transition-colors"
                >
                  Dispatch via Email App
                </a>

                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="px-4 py-2 bg-white border border-[#E1E9E2] text-[#18372A] hover:bg-[#F4F7F4] font-semibold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  {copied ? "Copied to Clipboard!" : "Copy Details"}
                </button>

                <a
                  href="tel:+919019731057"
                  onClick={() => trackPhoneClick("enquiry_confirmation_phone")}
                  className="px-4 py-2 bg-white border border-[#E1E9E2] text-[#18372A] hover:bg-[#F4F7F4] font-semibold rounded-xl text-xs transition-colors"
                >
                  Call +91 90197 31057
                </a>
              </div>

              <div className="pt-6 border-t border-[#E1E9E2] text-xs text-[#68766E]">
                <span>Want to edit details or submit another inquiry? </span>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="text-[#16804A] font-bold underline hover:text-[#12693C] cursor-pointer"
                >
                  Edit enquiry form
                </button>
              </div>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {/* Honeypot Spam Trap (hidden from human users & screen readers) */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="website_url">Leave this field empty</label>
                <input
                  type="text"
                  id="website_url"
                  name="website_url"
                  tabIndex={-1}
                  autoComplete="off"
                  value={formData.website_url}
                  onChange={handleChange}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="name"
                    className="block text-xs font-bold uppercase tracking-wider text-[#18372A] mb-2"
                  >
                    Your Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    autoComplete="name"
                    value={formData.name}
                    onFocus={handleFirstInteraction}
                    onChange={handleChange}
                    placeholder="e.g. Ramesh Kumar"
                    aria-invalid={!!errors.name}
                    aria-describedby={errors.name ? "name-error" : undefined}
                    className={`w-full bg-white border ${
                      errors.name ? "border-red-500" : "border-[#E1E9E2]"
                    } rounded-xl px-4 py-3 text-sm text-[#18372A] placeholder-[#68766E]/60 focus:border-[#16804A] focus:ring-1 focus:ring-[#16804A] focus:outline-none transition-colors`}
                  />
                  {errors.name && (
                    <p id="name-error" className="text-xs text-red-600 mt-1.5 font-medium" role="alert">
                      {errors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="email"
                    className="block text-xs font-bold uppercase tracking-wider text-[#18372A] mb-2"
                  >
                    Business Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    autoComplete="email"
                    value={formData.email}
                    onFocus={handleFirstInteraction}
                    onChange={handleChange}
                    placeholder="name@company.com"
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? "email-error" : undefined}
                    className={`w-full bg-white border ${
                      errors.email ? "border-red-500" : "border-[#E1E9E2]"
                    } rounded-xl px-4 py-3 text-sm text-[#18372A] placeholder-[#68766E]/60 focus:border-[#16804A] focus:ring-1 focus:ring-[#16804A] focus:outline-none transition-colors`}
                  />
                  {errors.email && (
                    <p id="email-error" className="text-xs text-red-600 mt-1.5 font-medium" role="alert">
                      {errors.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div>
                  <label
                    htmlFor="phone"
                    className="block text-xs font-bold uppercase tracking-wider text-[#18372A] mb-2"
                  >
                    Phone / WhatsApp
                  </label>
                  <input
                    type="tel"
                    id="phone"
                    name="phone"
                    autoComplete="tel"
                    value={formData.phone}
                    onFocus={handleFirstInteraction}
                    onChange={handleChange}
                    placeholder="+91 98765 43210"
                    className="w-full bg-white border border-[#E1E9E2] rounded-xl px-4 py-3 text-sm text-[#18372A] placeholder-[#68766E]/60 focus:border-[#16804A] focus:ring-1 focus:ring-[#16804A] focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="company"
                    className="block text-xs font-bold uppercase tracking-wider text-[#18372A] mb-2"
                  >
                    Company (Optional)
                  </label>
                  <input
                    type="text"
                    id="company"
                    name="company"
                    autoComplete="organization"
                    value={formData.company}
                    onFocus={handleFirstInteraction}
                    onChange={handleChange}
                    placeholder="Company name"
                    className="w-full bg-white border border-[#E1E9E2] rounded-xl px-4 py-3 text-sm text-[#18372A] placeholder-[#68766E]/60 focus:border-[#16804A] focus:ring-1 focus:ring-[#16804A] focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="division"
                    className="block text-xs font-bold uppercase tracking-wider text-[#18372A] mb-2"
                  >
                    Primary Need
                  </label>
                  <select
                    id="division"
                    name="division"
                    value={formData.division}
                    onFocus={handleFirstInteraction}
                    onChange={handleChange}
                    className="w-full bg-white border border-[#E1E9E2] rounded-xl px-4 py-3 text-sm text-[#18372A] focus:border-[#16804A] focus:ring-1 focus:ring-[#16804A] focus:outline-none transition-colors"
                  >
                    <option value="ANSTAT AI & Automation">AI &amp; Workflow Automation</option>
                    <option value="ANSTAT Technology">Custom Software &amp; Web</option>
                    <option value="ANSTAT Business Solutions">Consulting &amp; Operations</option>
                    <option value="ANSTAT Growth & Media">Growth, SEO &amp; Media</option>
                    <option value="Integrated / Multiple Divisions">Integrated Multi-Division</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="description"
                  className="block text-xs font-bold uppercase tracking-wider text-[#18372A] mb-2"
                >
                  What are you trying to build or automate? <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="description"
                  name="description"
                  rows={4}
                  value={formData.description}
                  onFocus={handleFirstInteraction}
                  onChange={handleChange}
                  placeholder="Briefly describe your workflow bottleneck, software requirements, or growth goal..."
                  aria-invalid={!!errors.description}
                  aria-describedby={errors.description ? "description-error" : undefined}
                  className={`w-full bg-white border ${
                    errors.description ? "border-red-500" : "border-[#E1E9E2]"
                  } rounded-xl px-4 py-3 text-sm text-[#18372A] placeholder-[#68766E]/60 focus:border-[#16804A] focus:ring-1 focus:ring-[#16804A] focus:outline-none transition-colors`}
                />
                {errors.description && (
                  <p id="description-error" className="text-xs text-red-600 mt-1.5 font-medium" role="alert">
                    {errors.description}
                  </p>
                )}
              </div>

              {/* Optional Timeline & Budget toggle to reduce initial form friction */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowOptionalScope(!showOptionalScope)}
                  className="text-xs font-bold text-[#16804A] hover:underline cursor-pointer"
                >
                  {showOptionalScope
                    ? "− Hide optional timeline & budget details"
                    : "+ Add optional timeline & budget details"}
                </button>

                {showOptionalScope && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-4 pt-4 border-t border-[#E1E9E2]">
                    <div>
                      <label
                        htmlFor="timeline"
                        className="block text-xs font-bold uppercase tracking-wider text-[#18372A] mb-2"
                      >
                        Expected Timeline
                      </label>
                      <select
                        id="timeline"
                        name="timeline"
                        value={formData.timeline}
                        onChange={handleChange}
                        className="w-full bg-white border border-[#E1E9E2] rounded-xl px-4 py-3 text-sm text-[#18372A] focus:border-[#16804A] focus:ring-1 focus:ring-[#16804A] focus:outline-none transition-colors"
                      >
                        <option value="Immediate (< 1 Month)">Immediate (&lt; 1 Month)</option>
                        <option value="1 - 3 Months">1 - 3 Months</option>
                        <option value="3 - 6 Months">3 - 6 Months</option>
                        <option value="Exploratory / Planning">Exploratory / Planning</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="budget"
                        className="block text-xs font-bold uppercase tracking-wider text-[#18372A] mb-2"
                      >
                        Estimated Budget Range
                      </label>
                      <select
                        id="budget"
                        name="budget"
                        value={formData.budget}
                        onChange={handleChange}
                        className="w-full bg-white border border-[#E1E9E2] rounded-xl px-4 py-3 text-sm text-[#18372A] focus:border-[#16804A] focus:ring-1 focus:ring-[#16804A] focus:outline-none transition-colors"
                      >
                        <option value="To Be Scoped">To Be Scoped After Audit</option>
                        <option value="₹50,000 - ₹1,50,000">₹50,000 - ₹1,50,000</option>
                        <option value="₹1,50,000 - ₹5,00,000">₹1,50,000 - ₹5,00,000</option>
                        <option value="₹5,00,000 - ₹15,00,000">₹5,00,000 - ₹15,00,000</option>
                        <option value="₹15,00,000+ / Enterprise">₹15,00,000+ / Enterprise</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-3 flex flex-col sm:flex-row items-center justify-between gap-4">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-primary w-full sm:w-auto text-sm py-3.5 px-8 shadow-sm flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Submitting Enquiry...</span>
                    </>
                  ) : (
                    <>
                      <span>Send Project Enquiry</span>
                      <svg className="w-4 h-4 ml-1" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path
                          fillRule="evenodd"
                          d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </>
                  )}
                </button>

                <p className="text-xs text-[#68766E] text-center sm:text-right">
                  Next step: Technical scope review within 24 business hours.
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
