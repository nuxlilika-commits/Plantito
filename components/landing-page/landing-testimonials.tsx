import { Star } from "lucide-react"

const TESTIMONIALS = [
  {
    quote:
      "Deposit, Buy Seeds, then tap harvests on Plant. Earnings showed up right away.",
    name: "Maya R.",
    place: "Manila",
    rating: 5,
  },
  {
    quote:
      "I finally get Deposit vs Earnings. Plans stay funded; I only withdraw what’s claimed.",
    name: "Kenji T.",
    place: "Cebu",
    rating: 5,
  },
  {
    quote:
      "The timer on my plant is clear. When a bubble pops, I claim and check Wallet.",
    name: "Sara A.",
    place: "Davao",
    rating: 4,
  },
  {
    quote:
      "Next plant stayed locked until I finished the current one. That rule is easy to follow.",
    name: "Luis M.",
    place: "Quezon City",
    rating: 5,
  },
  {
    quote:
      "Transactions shows every deposit and harvest. I don’t guess where my money went.",
    name: "Amina K.",
    place: "Iloilo",
    rating: 5,
  },
  {
    quote:
      "Opened an account on my phone, deposited, bought a plant plan the same day.",
    name: "Chris P.",
    place: "Baguio",
    rating: 4,
  },
  {
    quote:
      "Withdraw from Earnings only—no mix-ups with Deposit. That alone made me trust it.",
    name: "Hana L.",
    place: "Makati",
    rating: 5,
  },
  {
    quote:
      "Daily check-in plus plant harvests keep me opening the app without confusion.",
    name: "Diego S.",
    place: "Cagayan de Oro",
    rating: 5,
  },
] as const

function RatingStars({ rating }: { rating: number }) {
  return (
    <div
      className="flex items-center gap-0.5"
      aria-label={`${rating} out of 5 stars`}
    >
      {Array.from({ length: 5 }, (_, index) => {
        const filled = index < rating
        return (
          <Star
            key={index}
            aria-hidden
            className={
              filled
                ? "size-3.5 fill-lime-400 text-lime-400"
                : "size-3.5 fill-transparent text-slate-300"
            }
          />
        )
      })}
    </div>
  )
}

function TestimonialCard({
  quote,
  name,
  place,
  rating,
}: {
  quote: string
  name: string
  place: string
  rating: number
}) {
  return (
    <figure className="flex w-[17.5rem] shrink-0 flex-col justify-between border border-[#d1d5db] bg-white px-4 py-4 sm:w-[19.5rem] sm:px-5">
      <div>
        <RatingStars rating={rating} />
        <blockquote className="mt-3 text-[15px] leading-6 text-slate-700">
          “{quote}”
        </blockquote>
      </div>
      <figcaption className="mt-4 flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold text-slate-950">{name}</span>
        <span className="text-xs font-medium tracking-wide text-lime-700">
          {place}
        </span>
      </figcaption>
    </figure>
  )
}

export function LandingTestimonials() {
  const loop = [...TESTIMONIALS, ...TESTIMONIALS]

  return (
    <section
      id="stories"
      aria-labelledby="testimonials-heading"
      className="scroll-mt-24 py-8 sm:py-12"
    >
      <style>{`
        @keyframes lp-marquee {
          from { transform: translate3d(0, 0, 0); }
          to { transform: translate3d(-50%, 0, 0); }
        }
        .lp-marquee-track {
          width: max-content;
          animation: lp-marquee 42s linear infinite;
        }
        .lp-marquee-shell:hover .lp-marquee-track,
        .lp-marquee-shell:focus-within .lp-marquee-track {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          .lp-marquee-track { animation: none !important; }
        }
      `}</style>

      <div className="mx-auto max-w-5xl px-3 sm:px-6">
        <h2
          id="testimonials-heading"
          className="font-brand text-balance text-[1.5rem] font-bold tracking-tight text-slate-950 sm:text-3xl"
        >
          Member stories
        </h2>
        <p className="mt-2 max-w-lg text-sm leading-6 text-slate-600">
          How people use Deposit, Buy Seeds, Plant harvests, and Earnings.
        </p>
      </div>

      <div className="lp-marquee-shell relative mt-5 overflow-hidden sm:mt-6">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-[#f4f7f0] to-transparent sm:w-14"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-[#f4f7f0] to-transparent sm:w-14"
        />

        <ul className="lp-marquee-track flex gap-3 px-3 sm:gap-3.5 sm:px-6">
          {loop.map((item, index) => (
            <li
              key={`${item.name}-${index}`}
              aria-hidden={index >= TESTIMONIALS.length}
            >
              <TestimonialCard {...item} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
