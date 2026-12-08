import type { WalletRequestGate } from "@/lib/supabase/data"

export function formatWalletGateMessage(gate: WalletRequestGate): string | null {
  if (gate.pendingCount >= gate.maxPending) {
    return `You already have ${gate.pendingCount} pending ${gate.kind} request${gate.pendingCount === 1 ? "" : "s"}. Wait for review before submitting another.`
  }
  if (gate.secondsRemaining > 0) {
    const minutes = Math.floor(gate.secondsRemaining / 60)
    const seconds = gate.secondsRemaining % 60
    const wait =
      minutes > 0
        ? `${minutes}m ${seconds.toString().padStart(2, "0")}s`
        : `${seconds}s`
    return `Please wait ${wait} before submitting another ${gate.kind}.`
  }
  return null
}
