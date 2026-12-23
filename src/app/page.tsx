import type { Metadata } from 'next'
import Link from 'next/link'
import MotionProvider from '@/components/landing/motion-provider'
import LandingNav from '@/components/landing/landing-nav'
import LandingHero from '@/components/landing/landing-hero'
import AnatomyExplorer from '@/components/landing/anatomy-explorer'
import KneeExplorer from '@/components/landing/knee-explorer'
import ProductShowcase from '@/components/landing/product-showcase'
import PatientJourney from '@/components/landing/patient-journey'
import LandingFeatures from '@/components/landing/landing-features'
import LandingSteps from '@/components/landing/landing-steps'
import LandingFaq from '@/components/landing/landing-faq'
import LandingCta from '@/components/landing/landing-cta'
import { CursorGlow } from '@/components/landing/ambient'

export const metadata: Metadata = {
  description: 'Orthopaedic clinic software: queue, consults, prescriptions, billing, surgery tracking and follow-ups in one place.',
}

const linkClass = 'inline-flex min-h-9 items-center transition-colors hover:text-teal-300'

/* Server-rendered, static */
function Footer() {
  return (
    <footer id="contact" className="border-t border-cyan-300/10 bg-[#040917] px-6 pt-14 pb-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-10 grid grid-cols-1 gap-10 md:grid-cols-[2fr_1fr_1fr]">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icon.png" alt="" className="size-7 rounded-md" />
              <span className="font-semibold text-white">RF <span className="text-teal-400">HEALTH</span> ORTHO</span>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-slate-300">
              A product by <a href="https://rapdfly.com" target="_blank" rel="noopener noreferrer" className="text-teal-300 hover:underline">RAPDFLY</a>. Built for orthopaedic clinics across India.
            </p>
            <p className="text-xs text-slate-400">Data hosted in India · DPDP consent built in</p>
          </div>
          <div>
            <h3 className="mb-2 font-semibold text-white">Product</h3>
            <ul className="text-sm text-slate-300">
              <li><Link href="/login" className={linkClass}>Sign In</Link></li>
              <li><Link href="/signup" className={linkClass}>Register your clinic</Link></li>
              <li><a href="#platform" className={linkClass}>See the app</a></li>
              <li><a href="#features" className={linkClass}>Features</a></li>
              <li><a href="#how-it-works" className={linkClass}>How it works</a></li>
            </ul>
          </div>
          <div>
            <h3 className="mb-2 font-semibold text-white">Contact</h3>
            <p className="text-sm text-slate-300">For a demo or support, visit our website.</p>
            <a href="https://rapdfly.com" target="_blank" rel="noopener noreferrer" className={`${linkClass} text-sm font-medium text-teal-300`}>rapdfly.com</a>
          </div>
        </div>
        <div className="flex flex-col items-start justify-between gap-3 border-t border-cyan-300/10 pt-6 text-xs text-slate-400 md:flex-row md:items-center">
          <span>© {new Date().getFullYear()} RAPDFLY. All rights reserved.</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>
              3D bones: <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html" target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:text-slate-200 hover:underline">BodyParts3D, © DBCLS, CC BY 4.0</a> (modified)
            </span>
            <Link href="/privacy" className="hover:text-slate-200">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-slate-200">Terms of Use</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}

export default function LandingPage() {
  return (
    <MotionProvider>
      <div className="landing min-h-screen overflow-x-clip bg-[#050b1d] font-sans text-white">
        <CursorGlow />
        <LandingNav />
        <main>
          <LandingHero />
          <AnatomyExplorer />
          <KneeExplorer />
          <ProductShowcase />
          <PatientJourney />
          <LandingFeatures />
          <LandingSteps />
          <LandingFaq />
          <LandingCta />
        </main>
        <Footer />
      </div>
    </MotionProvider>
  )
}
