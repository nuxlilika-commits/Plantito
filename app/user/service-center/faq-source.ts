import "server-only"

import { createClient } from "@supabase/supabase-js"

import {
  defaultServiceCenterFaqs,
  serviceCenterDestinations,
  type ServiceCenterFaq,
} from "./faq"

export async function getServiceCenterFaqs(): Promise<ServiceCenterFaq[]> {
  const url = process.env.SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!url || !key) return defaultServiceCenterFaqs

  try {
    const supabase = createClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { data, error } = await supabase
      .from("service_center_faqs")
      .select("id, question, answer, destination")
      .order("id")
      .limit(30)
      .abortSignal(AbortSignal.timeout(3000))

    if (error) return defaultServiceCenterFaqs

    const faqs = new Map(defaultServiceCenterFaqs.map((faq) => [faq.id, faq]))
    for (const faq of data) {
      if (Object.hasOwn(serviceCenterDestinations, faq.destination)) {
        faqs.set(faq.id, faq as ServiceCenterFaq)
      }
    }
    return Array.from(faqs.values())
  } catch {
    return defaultServiceCenterFaqs
  }
}
