import type { PaymentKind } from "@/lib/mock/payment-modes"

const PH_MOBILE = /^(?:\+?63|0)9\d{9}$/
const BANK_ACCOUNT = /^\d{10,16}$/

/** Strip spaces and dashes for format checks. */
export function normalizeAccountNumber(value: string) {
  return value.replace(/[\s-]+/g, "")
}

export function validatePaymentAccountNumber(
  kind: PaymentKind,
  accountNumber: string,
): string | null {
  const raw = accountNumber.trim()
  if (!raw) return "Enter an account / mobile number."

  const compact = normalizeAccountNumber(raw)

  if (kind === "gcash" || kind === "maya" || kind === "gotyme") {
    if (!PH_MOBILE.test(compact)) {
      return "Use a Philippine mobile number (09XXXXXXXXX or +639XXXXXXXXX)."
    }
    return null
  }

  if (kind === "bank" || kind === "bpi") {
    if (!BANK_ACCOUNT.test(compact)) {
      return "Bank account numbers should be 10–16 digits."
    }
    return null
  }

  if (compact.length < 4) {
    return "Account / mobile number looks too short."
  }

  return null
}
