import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { AppShell } from "@/components/layout/AppShell"
import { GlobalSearch } from "@/components/search/GlobalSearch"
import { seedDefaultStages } from "@/lib/services/pipeline"

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  // Seed pipeline stages on first visit
  await seedDefaultStages(supabase, user.id)

  return (
    <AppShell>
      <GlobalSearch />
      {children}
    </AppShell>
  )
}
