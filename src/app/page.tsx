import Link from "next/link";

/* ── icon helpers (inline SVG, no extra package) ───────────────────────── */
function Icon({ d, className = "w-6 h-6" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}
      strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={d} />
    </svg>
  );
}

const FEATURES = [
  {
    icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
    title: "Digital Prescriptions",
    desc: "Generate branded PDF prescriptions with drug sets, follow-up notes, and patient fees — printed or shared in seconds.",
  },
  {
    icon: "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z",
    title: "Appointment & Billing",
    desc: "Schedule consultations, track walk-ins, collect fees by cash/UPI/card, and auto-generate receipts with itemised bills.",
  },
  {
    icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z",
    title: "Multi-Doctor Clinics",
    desc: "Role-based access for Doctors, Assistants, and Front-desk staff. Each doctor gets their own letterhead and patient list.",
  },
  {
    icon: "M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z",
    title: "Imaging & Radiology",
    desc: "Attach X-ray and MRI reports to encounters, annotate findings, and include imaging results in printed records.",
  },
  {
    icon: "M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253",
    title: "Exercise Handouts",
    desc: "Send patients illustrated physiotherapy handouts with their prescribed exercises — customised per diagnosis.",
  },
  {
    icon: "M12 18h.01M8 21h8a2 2 0 002-2v-2a2 2 0 00-2-2H8a2 2 0 00-2 2v2a2 2 0 002 2zM12 3v9m0 0l-3-3m3 3l3-3",
    title: "Mobile & Desktop Ready",
    desc: "Works seamlessly on phones, tablets, and large screens. Doctors can consult on a tablet; front desk runs on a PC.",
  },
];

const STEPS = [
  {
    num: "01",
    title: "Register Your Clinic",
    desc: "Sign up, add your clinic details, letterhead logo, and invite your team. Ready in minutes.",
  },
  {
    num: "02",
    title: "Consult & Prescribe",
    desc: "Open a patient encounter, record diagnosis, add drugs from your personal drug sets, and write notes — all in one screen.",
  },
  {
    num: "03",
    title: "Print & Share Reports",
    desc: "Generate a branded PDF prescription with fees attached, share it via WhatsApp or print it at the front desk.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans">

      {/* ── Navbar ────────────────────────────────────────────────────────── */}
      <header className="fixed top-0 inset-x-0 z-50 bg-slate-950/80 backdrop-blur-md border-b border-white/5">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.png" alt="" className="w-7 h-7 rounded-md" />
            <span className="font-semibold tracking-tight text-white">
              RF <span className="text-teal-400">HEALTH</span> ORTHO
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm text-slate-400">
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-white transition-colors">How it works</a>
            <a href="#contact" className="hover:text-white transition-colors">Contact</a>
          </nav>
          <Link
            href="/login"
            className="text-sm bg-teal-600 hover:bg-teal-500 text-white px-4 py-2 rounded-full font-medium transition-colors"
          >
            Sign In
          </Link>
        </div>
      </header>

      {/* ── Hero ──────────────────────────────────────────────────────────── */}
      <section
        className="relative min-h-screen flex items-center justify-center text-center px-6 pt-16"
        style={{
          backgroundImage: "url(/login-bg.png)",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        {/* overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/70 via-slate-950/60 to-slate-950" />

        <div className="relative z-10 max-w-3xl mx-auto space-y-8">
          <div className="inline-flex items-center gap-2 bg-teal-900/50 border border-teal-700/50 text-teal-300 text-xs font-medium px-3 py-1.5 rounded-full backdrop-blur">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
            Orthopaedic Clinic Management · by RAPDFLY
          </div>

          <h1 className="text-4xl md:text-6xl font-bold leading-tight tracking-tight">
            Smart Orthopaedic{" "}
            <span className="text-teal-400">Practice Management</span>
          </h1>

          <p className="text-lg md:text-xl text-slate-300 max-w-2xl mx-auto leading-relaxed">
            RF Health Ortho helps orthopaedic clinics manage patients, write prescriptions,
            handle billing, and share reports — all from one clean, fast interface.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/login"
              className="w-full sm:w-auto text-center bg-teal-600 hover:bg-teal-500 text-white text-base font-semibold px-8 py-3.5 rounded-full transition-colors shadow-lg shadow-teal-900/40"
            >
              Get Started →
            </Link>
            <a
              href="#features"
              className="w-full sm:w-auto text-center bg-white/10 hover:bg-white/15 border border-white/20 text-white text-base font-medium px-8 py-3.5 rounded-full backdrop-blur transition-colors"
            >
              See Features
            </a>
          </div>

          {/* stats strip */}
          <div className="flex flex-wrap justify-center gap-8 pt-6 text-sm text-slate-400">
            {[["Multi-clinic", "support"], ["Role-based", "access"], ["PDF", "prescriptions"], ["ABDM", "ready"]].map(([a, b]) => (
              <div key={a} className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-teal-500/20 flex items-center justify-center">
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
                </span>
                <span className="text-white font-medium">{a}</span> {b}
              </div>
            ))}
          </div>
        </div>

        {/* scroll cue */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce text-slate-500">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </section>

      {/* ── Features ──────────────────────────────────────────────────────── */}
      <section id="features" className="py-24 px-6 bg-slate-950">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16 space-y-3">
            <span className="text-teal-400 text-sm font-semibold uppercase tracking-widest">Features</span>
            <h2 className="text-3xl md:text-4xl font-bold">Everything your clinic needs</h2>
            <p className="text-slate-400 text-lg max-w-xl mx-auto">
              Built specifically for orthopaedic workflows — from first consultation to follow-up.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="bg-slate-900 border border-slate-800 hover:border-teal-800/60 rounded-2xl p-6 space-y-4 transition-colors group"
              >
                <div className="w-11 h-11 rounded-xl bg-teal-900/40 border border-teal-800/40 flex items-center justify-center text-teal-400 group-hover:bg-teal-900/60 transition-colors">
                  <Icon d={f.icon} className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-white text-base">{f.title}</h3>
                <p className="text-slate-400 text-sm leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it Works ──────────────────────────────────────────────────── */}
      <section id="how-it-works" className="py-24 px-6 bg-slate-900/50">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-16 space-y-3">
            <span className="text-teal-400 text-sm font-semibold uppercase tracking-widest">How it works</span>
            <h2 className="text-3xl md:text-4xl font-bold">Up and running in minutes</h2>
            <p className="text-slate-400 text-lg max-w-xl mx-auto">
              No complex setup. No training needed. Start seeing patients the same day.
            </p>
          </div>

          <div className="relative">
            {/* connector line */}
            <div className="hidden md:block absolute left-[2.6rem] top-12 bottom-12 w-px bg-gradient-to-b from-teal-700/60 via-teal-700/30 to-transparent" />

            <div className="space-y-10">
              {STEPS.map((s, i) => (
                <div key={s.num} className="flex gap-6 items-start">
                  <div className="flex-none w-[5.2rem] flex justify-center">
                    <div className="w-14 h-14 rounded-2xl bg-teal-900/50 border border-teal-700/50 flex items-center justify-center">
                      <span className="text-teal-400 font-bold text-lg">{s.num}</span>
                    </div>
                  </div>
                  <div className="flex-1 pt-3 pb-2">
                    <h3 className="font-semibold text-white text-xl mb-2">{s.title}</h3>
                    <p className="text-slate-400 leading-relaxed">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="text-center mt-16">
            <Link
              href="/login"
              className="inline-block bg-teal-600 hover:bg-teal-500 text-white text-base font-semibold px-10 py-4 rounded-full transition-colors shadow-lg shadow-teal-900/40"
            >
              Start for free →
            </Link>
          </div>
        </div>
      </section>

      {/* ── Footer ────────────────────────────────────────────────────────── */}
      <footer id="contact" className="border-t border-slate-800 bg-slate-950 py-12 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 mb-10">
            {/* brand */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/icon.png" alt="" className="w-7 h-7 rounded-md" />
                <span className="font-semibold text-white">
                  RF <span className="text-teal-400">HEALTH</span> ORTHO
                </span>
              </div>
              <p className="text-slate-400 text-sm leading-relaxed">
                A product by{" "}
                <a href="https://rapdfly.com" target="_blank" rel="noopener noreferrer"
                  className="text-teal-400 hover:underline">
                  RAPDFLY
                </a>
                . Built for orthopaedic clinics across India.
              </p>
            </div>

            {/* quick links */}
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-white uppercase tracking-wider">Quick links</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li><Link href="/login" className="hover:text-teal-400 transition-colors">Sign In</Link></li>
                <li><a href="#features" className="hover:text-teal-400 transition-colors">Features</a></li>
                <li><a href="#how-it-works" className="hover:text-teal-400 transition-colors">How it works</a></li>
              </ul>
            </div>

            {/* contact */}
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-white uppercase tracking-wider">Contact</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li>
                  <a href="https://rapdfly.com" target="_blank" rel="noopener noreferrer"
                    className="hover:text-teal-400 transition-colors">
                    rapdfly.com
                  </a>
                </li>
                <li className="text-slate-500">For demo or support, visit our website</li>
              </ul>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} RAPDFLY. All rights reserved.</span>
            <div className="flex items-center gap-4">
              <Link href="/privacy" className="hover:text-slate-300 transition-colors">Privacy Policy</Link>
              <Link href="/terms" className="hover:text-slate-300 transition-colors">Terms of Use</Link>
            </div>
          </div>
        </div>
      </footer>

    </div>
  );
}
