import {
  getSupabaseBrowserClient,
  getSupabaseUser,
} from "@/lib/supabase/client"

export type AppRole = "member" | "admin"

export async function getCurrentAppRole(): Promise<AppRole | null> {
  const supabase = getSupabaseBrowserClient()
  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession()
  if (sessionError) throw sessionError
  if (!sessionData.session) return null

  const {
    data: { user },
    error: userError,
  } = await getSupabaseUser()

  if (userError) throw userError
  if (!user) return null

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  if (profileError) throw profileError
  if (profile.role !== "member" && profile.role !== "admin") {
    throw new Error("This account does not have an authorized role.")
  }

  return profile.role
}
