import Link from "next/link"
import { connection } from "next/server"
import { Suspense } from "react"

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { ProfileChromeHeader } from "@/components/user/profile-chrome-header"
import { UserPageFrame } from "@/components/user/user-page-frame"

import { defaultServiceCenterFaqs, serviceCenterDestinations, type ServiceCenterFaq } from "./faq"
import { getServiceCenterFaqs } from "./faq-source"

function CommonQuestions({ faqs }: { faqs: ServiceCenterFaq[] }) {
  return (
    <section aria-labelledby="service-center-faq-title">
      <h2 id="service-center-faq-title" className="mb-2 text-sm font-semibold text-slate-100">
        Common questions
      </h2>
      <Accordion type="single" collapsible className="rounded-2xl bg-slate-800/60 px-4 ring-1 ring-slate-700/60">
        {faqs.map((faq) => {
          const destination = serviceCenterDestinations[faq.destination]

          return (
            <AccordionItem key={faq.id} value={faq.id} className="border-slate-700/60">
              <AccordionTrigger className="py-3 text-slate-100">{faq.question}</AccordionTrigger>
              <AccordionContent className="space-y-2 text-xs leading-relaxed text-slate-300">
                <div>{faq.answer}</div>
                <Link href={destination.href} className="inline-flex font-medium text-lime-300">
                  {destination.label}
                </Link>
              </AccordionContent>
            </AccordionItem>
          )
        })}
      </Accordion>
    </section>
  )
}

async function CurrentQuestions() {
  await connection()
  return <CommonQuestions faqs={await getServiceCenterFaqs()} />
}

export default function ServiceCenterPage() {
  return (
    <UserPageFrame
      gap="none"
      withBottomNav={false}
      bodyClassName="!px-0 !pt-0"
      header={
        <ProfileChromeHeader
          title="FAQ"
          backHref="/user/profile"
          backLabel="Back to profile"
          right={null}
        />
      }
    >
      <div className="flex flex-1 flex-col gap-6 px-5 pb-8 pt-6">
        <Suspense fallback={<CommonQuestions faqs={defaultServiceCenterFaqs} />}>
          <CurrentQuestions />
        </Suspense>
      </div>
    </UserPageFrame>
  )
}
