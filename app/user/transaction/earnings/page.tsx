import { redirect } from "next/navigation"

/** Claimed earnings now live in the combined Transactions list. */
export default function ClaimedEarningsRedirectPage() {
  redirect("/user/transaction")
}
