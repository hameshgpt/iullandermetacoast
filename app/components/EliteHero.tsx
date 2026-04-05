import Image from "next/image";
import Link from "next/link";
import { ArrowRight, PhoneCall, ShieldCheck, Users } from "lucide-react";

type EliteHeroProps = {
  logoSrc?: string;
};

export default function EliteHero({
  logoSrc = "/mcf_logo_final_transparent.png",
}: EliteHeroProps) {
  return (
    <section className="relative isolate overflow-hidden bg-[#03162B] text-white">
      {/* Base background */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_28%,rgba(21,120,255,0.16),transparent_26%),radial-gradient(circle_at_72%_30%,rgba(34,165,89,0.10),transparent_24%),linear-gradient(135deg,#041325_0%,#072447_45%,#03162B_100%)]" />

      {/* Ambient vignettes */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_48%,rgba(0,0,0,0.22)_100%)]" />
      <div className="absolute -left-24 top-20 h-72 w-72 rounded-full bg-[#22A559]/10 blur-3xl" />
      <div className="absolute right-0 top-0 h-[28rem] w-[28rem] rounded-full bg-[#0E3A66]/35 blur-3xl" />

      {/* Grid / line texture */}
      <div className="absolute inset-0 opacity-[0.08] [background-image:linear-gradient(rgba(255,255,255,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.12)_1px,transparent_1px)] [background-size:64px_64px]" />

      {/* Large watermark logo */}
      <div className="pointer-events-none absolute inset-y-0 right-[-8%] hidden w-[62rem] items-center justify-center lg:flex">
        <div className="relative h-[46rem] w-[46rem] opacity-[0.07] blur-[1px]">
          <Image
            src={logoSrc}
            alt=""
            fill
            priority
            className="object-contain"
          />
        </div>
      </div>

      {/* Subtle signal arcs */}
      <svg
        className="pointer-events-none absolute right-[-8rem] top-10 hidden h-[34rem] w-[34rem] opacity-[0.14] lg:block"
        viewBox="0 0 600 600"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="300" cy="300" r="150" stroke="url(#g1)" strokeWidth="1.5" />
        <circle cx="300" cy="300" r="210" stroke="url(#g1)" strokeWidth="1.2" />
        <circle cx="300" cy="300" r="270" stroke="url(#g1)" strokeWidth="1" />
        <defs>
          <linearGradient id="g1" x1="0" y1="0" x2="600" y2="600">
            <stop stopColor="#ffffff" stopOpacity="0.42" />
            <stop offset="1" stopColor="#22A559" stopOpacity="0.1" />
          </linearGradient>
        </defs>
      </svg>

      <div className="relative mx-auto max-w-7xl px-6 pb-24 pt-24 sm:px-8 md:pb-28 md:pt-28 lg:px-12 lg:pb-32 lg:pt-32">
        <div className="max-w-3xl">
          {/* Eyebrow */}
          <div className="mb-6 inline-flex items-center gap-3 rounded-full border border-white/12 bg-white/6 px-4 py-2 backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-[#22A559] shadow-[0_0_20px_rgba(34,165,89,0.8)]" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.26em] text-white/78">
              Meta Coast Financial
            </span>
          </div>

          {/* Headline */}
          <h1 className="max-w-4xl text-balance text-5xl font-semibold leading-[0.95] tracking-[-0.04em] text-white sm:text-6xl md:text-7xl">
            Life Insurance Brokerage.
            <span className="mt-2 block text-[#22A559]">
              Built for Producers.
            </span>
          </h1>

          {/* Supporting copy */}
          <p className="mt-7 max-w-2xl text-lg leading-8 text-white/78 sm:text-xl font-light">
            Access high-intent inbound clients, structured sales systems, and the infrastructure to scale your production without chasing leads.
          </p>

          {/* Glass CTA rail with speed signal */}
          <div className="mt-10">
            <div className="inline-flex max-w-full flex-col gap-4 rounded-2xl border border-white/12 bg-white/8 p-3 shadow-[0_20px_80px_rgba(0,0,0,0.35)] backdrop-blur-xl sm:flex-row sm:items-center">
              <Link
                href="/apply"
                className="inline-flex items-center justify-center rounded-xl bg-[#22A559] px-8 py-4 text-[16px] font-bold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-[#1d924d] hover:shadow-[0_10px_30px_rgba(34,165,89,0.35)]"
              >
                Start Taking Calls
                <ArrowRight className="ml-2 h-5 w-5" />
              </Link>

              <Link
                href="#opportunity"
                className="inline-flex items-center justify-center rounded-xl border border-white/14 bg-white/6 px-8 py-4 text-[16px] font-bold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-white/10"
              >
                See How It Works
              </Link>
            </div>
            
            {/* Speed Signal */}
            <div className="mt-5 flex items-center justify-start gap-4 pl-2 opacity-80">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#22A559]"></span>
                <span className="text-sm font-medium text-white/90">Takes 2 minutes</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#22A559]"></span>
                <span className="text-sm font-medium text-white/90">Inbound calls. No cold prospecting.</span>
              </div>
            </div>
          </div>

          {/* Value strip */}
          <div className="mt-10 grid max-w-3xl grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/[0.045] p-4 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <div className="rounded-xl border border-white/10 bg-white/8 p-2">
                  <PhoneCall className="h-4 w-4 text-[#22A559]" />
                </div>
                <div>
                  <div className="text-xs uppercase tracking-[0.18em] text-white/45">
                    FULLY INBOUND
                  </div>
                  <div className="mt-1 text-sm font-medium text-white/90">
                    High-intent life insurance clients
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.045] p-4 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <div className="rounded-xl border border-white/10 bg-white/8 p-2">
                  <Users className="h-4 w-4 text-[#22A559]" />
                </div>
                <div>
                  <div className="text-xs uppercase tracking-[0.18em] text-white/45">
                    AGENT PLATFORM
                  </div>
                  <div className="mt-1 text-sm font-medium text-white/90">
                    Built for licensed producers to scale
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.045] p-4 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <div className="rounded-xl border border-white/10 bg-white/8 p-2">
                  <ShieldCheck className="h-4 w-4 text-[#22A559]" />
                </div>
                <div>
                  <div className="text-xs uppercase tracking-[0.18em] text-white/45">
                    FULL-SERVICE PORTAL
                  </div>
                  <div className="mt-1 text-sm font-medium text-white/90">
                    Proprietary routing and placement mapping
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom fade line */}
        <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
      </div>
    </section>
  );
}
