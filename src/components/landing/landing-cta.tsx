'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Reveal } from './section-heading'

export default function LandingCta() {
  return (
    <section className="px-6 py-24">
      <Reveal className="mx-auto max-w-6xl">
        <div className="lp-glass lp-card relative overflow-hidden rounded-3xl" data-lit="true">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(30rem_24rem_at_18%_50%,rgb(8_145_178/0.35),transparent_70%)]" />
          <div className="relative grid grid-cols-1 items-center gap-8 px-8 py-12 md:grid-cols-[14rem_1fr] md:px-14">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/landing/spine.webp" alt="" width={520} height={982} loading="lazy" className="lp-drift mx-auto hidden h-80 w-auto md:block" style={{ '--d': '4s', '--y': '-12px', '--x': '0px' } as React.CSSProperties} />
            <div>
              <h2 className="text-3xl leading-tight font-bold tracking-tight text-white md:text-4xl">
                Better clinic management. <span className="text-cyan-300">Smarter orthopaedic care.</span>
              </h2>
              <p className="mt-4 max-w-lg text-lg text-slate-300">Register your clinic, or sign in if you already have an account.</p>
              <div className="mt-8 flex flex-col gap-4 sm:flex-row">
                <Link href="/signup" className="lp-cta group flex items-center justify-center gap-2 rounded-full px-8 py-3.5 font-semibold text-white">Register your clinic <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></Link>
                <Link href="/login" className="flex items-center justify-center rounded-full border border-cyan-300/40 px-8 py-3.5 font-medium text-white transition-colors hover:border-cyan-300 hover:bg-cyan-300/10">Sign In</Link>
              </div>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  )
}
