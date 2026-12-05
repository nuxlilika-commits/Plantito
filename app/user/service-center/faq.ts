export const serviceCenterDestinations = {
  plans: { href: "/user/package", label: "Open Plans" },
  deposit: { href: "/user/wallet/deposit", label: "Open Deposit" },
  wallet: { href: "/user/wallet", label: "Open Wallet" },
  withdrawal: { href: "/user/wallet/withdrawal", label: "Open Withdraw" },
  transactions: { href: "/user/transaction", label: "Open Transactions" },
  plant: { href: "/user/plant", label: "Open Plant" },
  referral: { href: "/user/referral", label: "Open Referral" },
}

export type ServiceCenterFaq = {
  id: string
  question: string
  answer: string
  destination: keyof typeof serviceCenterDestinations
}

export const serviceCenterQuestionLimit = 300

export const serviceCenterSuggestedQuestions = [
  { faqId: "deposit-status", question: "Where’s my deposit?" },
  { faqId: "request-withdrawal", question: "How do I withdraw?" },
  { faqId: "claim-earnings", question: "How do I claim my earnings?" },
]

const freeformFaqPhrases: Record<string, readonly string[]> = {
  "deposit-status": [
    "deposit status",
    "deposit missing",
    "deposit not showing",
    "deposit not appeared",
    "deposit has not appeared",
    "deposit hasnt appeared",
    "deposit has not arrived",
    "deposit hasnt arrived",
    "deposit not credited",
    "deposit balance has not changed",
    "deposit balance hasnt changed",
    "money not in my balance",
    "sent money",
    "money not credited",
  ],
  "withdrawal-balance": [
    "withdraw deposit balance",
    "withdraw from deposit balance",
    "cant withdraw my deposit",
    "cannot withdraw my deposit",
    "withdrawal from deposit balance",
  ],
  "claim-earnings": [
    "claim my earnings",
    "claim earnings",
    "collect my earnings",
    "claim harvest",
    "harvest bubble",
  ],
  "request-deposit": [
    "add money",
    "add funds",
    "top up",
    "fund my wallet",
    "make a deposit",
    "deposit money",
  ],
  "request-withdrawal": [
    "request a withdrawal",
    "how to withdraw",
    "withdraw my earnings",
    "withdraw earnings",
    "withdraw money",
    "cash out",
    "payout",
  ],
  "withdrawal-status": [
    "withdrawal status",
    "withdrawal pending",
    "pending withdrawal",
    "withdrawal rejected",
    "rejected withdrawal",
    "withdrawal is pending",
    "withdrawal is still pending",
    "withdrawal is rejected",
    "withdrawal gets rejected",
    "withdrawal has not arrived",
    "where is my withdrawal",
  ],
  "transaction-history": [
    "transaction history",
    "payment history",
    "find my transaction",
    "past transactions",
    "older transactions",
    "transaction records",
    "history of payments",
  ],
  "start-plan": [
    "start my plan",
    "start a plan",
    "buy a plan",
    "invest in a plant",
    "choose a plant stage",
  ],
  "locked-plant": [
    "next plant locked",
    "next plant is locked",
    "next plan locked",
    "next plan is locked",
    "plant is locked",
    "unlock next plant",
    "cant buy the next plant",
    "cannot buy the next plant",
  ],
  referral: [
    "referral link",
    "invite link",
    "referral code",
    "invite code",
    "referral reward",
  ],
  "payment-reference": [
    "payment reference",
    "reference for a plan",
    "where do i enter my reference",
    "plan payment proof",
  ],
  "payment-methods": [
    "payment methods",
    "payment option",
    "pay for a plan",
    "pay for my plan",
    "how do i pay",
  ],
  "add-ewallet": [
    "add e-wallet",
    "add an e-wallet",
    "add gcash",
    "add maya",
    "payout account",
    "withdrawal account",
  ],
  "plant-progress": [
    "plant progress",
    "growth progress",
    "plant growth",
    "growth timer",
    "harvest timer",
    "ready to harvest",
  ],
}

function normalizeServiceCenterQuestion(question: string) {
  return question
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[.?!,…]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export function findServiceCenterFaq(
  question: string,
  faqs: ServiceCenterFaq[],
) {
  const normalized = normalizeServiceCenterQuestion(question)
  const suggestion = serviceCenterSuggestedQuestions.find(
    (item) =>
      normalizeServiceCenterQuestion(item.question) === normalized,
  )
  const exactMatch = faqs.find((faq) => faq.id === suggestion?.faqId)
    ?? faqs.find(
      (faq) => normalizeServiceCenterQuestion(faq.question) === normalized,
    )
  if (exactMatch) return exactMatch

  const matches = Object.entries(freeformFaqPhrases)
    .flatMap(([faqId, phrases]) => {
      const matchedPhrase = phrases
        .map(normalizeServiceCenterQuestion)
        .filter((phrase) => normalized.includes(phrase))
        .sort((a, b) => b.length - a.length)[0]
      const faq = faqs.find((item) => item.id === faqId)
      return matchedPhrase && faq ? [{ faq, score: matchedPhrase.length }] : []
    })
    .sort((a, b) => b.score - a.score)

  return matches[0]?.faq ?? null
}

export const defaultServiceCenterFaqs: ServiceCenterFaq[] = [
  {
    id: "deposit-status",
    question: "Why hasn't my deposit appeared in my balance?",
    answer:
      "Open Transactions and find your deposit. Pending means the request is under review. Once it's confirmed, the amount appears in your Deposit balance. If you already sent money and can't find the request, check the transaction details before submitting another request.",
    destination: "transactions",
  },
  {
    id: "withdrawal-balance",
    question: "Why can't I withdraw my Deposit balance?",
    answer:
      "Deposit balance is used to buy plant plans. Withdrawals come from your available Earnings, which you can see separately in Wallet.",
    destination: "wallet",
  },
  {
    id: "claim-earnings",
    question: "How do I claim my earnings?",
    answer:
      "Open Plant and tap a harvest bubble when it appears. The amount you claim goes to Wallet → Earnings. You can find the harvest entry in Transactions.",
    destination: "plant",
  },
  {
    id: "request-deposit",
    question: "How do I add money to my wallet?",
    answer:
      "Open Wallet → Deposit. Enter the amount, choose an available payment method, and tap Confirm deposit. You can check the request in Transactions.",
    destination: "deposit",
  },
  {
    id: "request-withdrawal",
    question: "How do I request a withdrawal?",
    answer:
      "Open Wallet → Withdraw. Enter an amount within your available Earnings, choose or add a payout account, and tap Request withdrawal.",
    destination: "withdrawal",
  },
  {
    id: "withdrawal-status",
    question: "Why is my withdrawal pending, and what happens if it's rejected?",
    answer:
      "Check Transactions for the request status. Plantito holds the requested amount from your available Earnings while the withdrawal is under review. If it's rejected, the held amount goes back to Earnings.",
    destination: "transactions",
  },
  {
    id: "transaction-history",
    question: "Where can I find my transaction history?",
    answer:
      "Open Transactions from the bottom menu. Search by transaction type or status, or filter by date. Clear any filters if you can't find an older entry.",
    destination: "transactions",
  },
  {
    id: "start-plan",
    question: "How do I start my first plan?",
    answer:
      "Open Plans and select an available plant stage. Review its price and growth time, then tap Continue to payment. After checkout, go to Plant to follow your progress.",
    destination: "plans",
  },
  {
    id: "locked-plant",
    question: "Why is the next plan or plant locked?",
    answer:
      "An active plan must finish before you can start another. The next plant unlocks when your current plant reaches 100% growth. You can check the timer and progress on Plant.",
    destination: "plant",
  },
  {
    id: "referral",
    question: "Where's my referral link, and when does an invite count?",
    answer:
      "Open Profile → Referral to copy your invite link. Your friend needs to sign up using your code and meet the deposit requirement shown under Referral rewards.",
    destination: "referral",
  },
  {
    id: "payment-reference",
    question: "Where do I enter my payment reference for a plan?",
    answer:
      "On the Payment screen, select your external payment method. Enter the transfer or receipt reference in the reference number field, then tap Submit proof.",
    destination: "plans",
  },
  {
    id: "payment-methods",
    question: "What payment methods can I use for a plan?",
    answer:
      "On the Payment screen, use your Deposit balance if you have enough funds, or choose one of the active external payment methods shown. External payments require a transaction reference before you submit the plan purchase.",
    destination: "plans",
  },
  {
    id: "add-ewallet",
    question: "How do I add an e-wallet for withdrawals?",
    answer:
      "Open Wallet → Withdraw and tap Add in the e-wallet section. Choose GCash, Maya, or bank, enter the account name and mobile or account number, then save it. Select the saved destination when requesting a withdrawal.",
    destination: "withdrawal",
  },
  {
    id: "plant-progress",
    question: "Where can I check my plant's growth progress?",
    answer:
      "Open Plant to see your active plant's growth progress and timer. When the harvest bubble appears, tap it to claim the earnings into Wallet → Earnings.",
    destination: "plant",
  },
]
