const TESTIMONIALS = [
  {
    quote: "Deposit to claim felt clear from day one. I always know where my funds sit.",
    name: "Maya R.",
    place: "Manila",
  },
  {
    quote: "Started a plan, watched the timer, claimed into Earnings. Simple loop.",
    name: "Kenji T.",
    place: "Tokyo",
  },
  {
    quote: "Love that withdrawals only come from Earnings—keeps plans protected.",
    name: "Sara A.",
    place: "Dubai",
  },
  {
    quote: "The wallet split finally makes sense. Deposit funds plans; Earnings pay out.",
    name: "Luis M.",
    place: "Lisbon",
  },
  {
    quote: "I track harvests on Plant and request payouts when I’m ready. No guesswork.",
    name: "Amina K.",
    place: "Nairobi",
  },
  {
    quote: "Opened an account overseas and the flow was the same—fund, grow, claim.",
    name: "Chris P.",
    place: "Toronto",
  },
  {
    quote: "Activity log shows every deposit and claim. That alone built trust for me.",
    name: "Hana L.",
    place: "Seoul",
  },
  {
    quote: "Short timelines, clear unlocks. I claim harvests without chasing support.",
    name: "Diego S.",
    place: "São Paulo",
  },
] as const

function TestimonialCard({
  quote,
  name,
  place,
}: {
  quote: string
  name: string
  place: string
}) {
  return (
    <figure className="flex w-[18.5rem] shrink-0 flex-col justify-between rounded-2xl bg-white/80 px-4 py-4 ring-1 ring-neutral-950/8 sm:w-[20rem] sm:px-5">
      <blockquote className="text-sm leading-6 text-neutral-700">
        “{quote}”
      </blockquote>
      <figcaption className="mt-4 flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold text-[#1c2418]">{name}</span>
        <span className="text-xs tracking-wide text-[#5f7a4f]">{place}</span>
      </figcaption>
    </figure>
  )
}

export function LandingTestimonials() {
  const loop = [...TESTIMONIALS, ...TESTIMONIALS]

  return (
    <section
      aria-label="Member testimonials"
      className="relative py-8 sm:py-10"
    >
      <style>{`
        @keyframes lp-marquee {
          from { transform: translate3d(0, 0, 0); }
          to { transform: translate3d(-50%, 0, 0); }
        }
        .lp-marquee-track {
          width: max-content;
          animation: lp-marquee 48s linear infinite;
        }
        .lp-marquee-shell:hover .lp-marquee-track {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          .lp-marquee-track { animation: none !important; }
        }
      `}</style>

      <div className="lp-marquee-shell relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-[#f4f1ea] to-transparent sm:w-16"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[#f4f1ea] to-transparent sm:w-16"
        />

        <ul className="lp-marquee-track flex gap-3 px-4 sm:gap-4">
          {loop.map((item, index) => (
            <li key={`${item.name}-${index}`} aria-hidden={index >= TESTIMONIALS.length}>
              <TestimonialCard {...item} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
