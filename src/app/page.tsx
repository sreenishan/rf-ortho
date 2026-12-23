import Link from 'next/link'
import LandingHero from '@/components/landing/landing-hero'
import LandingFeatures from '@/components/landing/landing-features'
import LandingSteps from '@/components/landing/landing-steps'
import MotionProvider from '@/components/landing/motion-provider'

/* ── Navbar (server-rendered, static) ───────────────────────────────────────── */
function Navbar() {
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-slate-950/80 backdrop-blur-md border-b border-white/5">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.png" alt="" className="w-7 h-7 rounded-md" />
          <span className="font-semibold tracking-tight text-white">
            RF <span className="text-teal-400">HEALTH</span> ORTHO
          </span>
        </div>
        <nav className="hidden md:flex items-center gap-6 text-sm text-slate-400">
          <a href="#features"    className="hover:text-white transition-colors">Features</a>
          <a href="#how-it-works" className="hover:text-white transition-colors">How it works</a>
          <a href="#contact"     className="hover:text-white transition-colors">Contact</a>
        </nav>
        <Link
          href="/login"
          className="text-sm bg-teal-600 hover:bg-teal-500 text-white px-4 py-2 rounded-full font-medium transition-colors"
        >
          Sign In
        </Link>
      </div>
    </header>
  )
}

/* ── Footer (server-rendered, static) ───────────────────────────────────────── */
function Footer() {
  return (
    <footer id="contact" className="border-t border-slate-800 bg-slate-950 py-12 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 mb-10">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icon.png" alt="" className="w-7 h-7 rounded-md" />
              <span className="font-semibold text-white">
                RF <span className="text-teal-400">HEALTH</span> ORTHO
              </span>
            </div>
            <p className="text-slate-400 text-sm leading-relaxed">
              A product by{' '}
              <a href="https://rapdfly.com" target="_blank" rel="noopener noreferrer"
                className="text-teal-400 hover:underline">RAPDFLY</a>.
              {' '}Built for orthopaedic clinics across India.
            </p>
            <p className="text-slate-600 text-xs">Data hosted in India · DPDP consent built in</p>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider">Quick links</h4>
            <ul className="space-y-2 text-sm text-slate-400">
              <li><Link href="/login"     className="hover:text-teal-400 transition-colors">Sign In</Link></li>
              <li><Link href="/signup"    className="hover:text-teal-400 transition-colors">Register your clinic</Link></li>
              <li><a href="#features"     className="hover:text-teal-400 transition-colors">Features</a></li>
              <li><a href="#how-it-works" className="hover:text-teal-400 transition-colors">How it works</a></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider">Contact</h4>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <a href="https://rapdfly.com" target="_blank" rel="noopener noreferrer"
                  className="hover:text-teal-400 transition-colors">rapdfly.com</a>
              </li>
              <li className="text-slate-500">For demo or support, visit our website</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} RAPDFLY. All rights reserved.</span>
          <div className="flex flex-wrap items-center gap-4">
            <span>
              Skeleton: <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html" target="_blank" rel="noopener noreferrer" className="hover:text-slate-300 transition-colors">BodyParts3D, © DBCLS, CC BY 4.0</a> (modified)
            </span>
            <Link href="/privacy" className="hover:text-slate-300 transition-colors">Privacy Policy</Link>
            <Link href="/terms"   className="hover:text-slate-300 transition-colors">Terms of Use</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}

/* ── Page ────────────────────────────────────────────────────────────────────── */
export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans">
      <Navbar />
      <MotionProvider>
        <LandingHero />
        <LandingFeatures />
        <LandingSteps />
      </MotionProvider>
      <Footer />
    </div>
  )
}
