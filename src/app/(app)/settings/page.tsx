"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { getStages } from "@/lib/services/pipeline"
import { Topbar } from "@/components/layout/Topbar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { PipelineStage } from "@/lib/types/database"

export default function SettingsPage() {
  const [stages, setStages] = useState<PipelineStage[]>([])
  const [email, setEmail] = useState("")

  useEffect(() => {
    const load = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (user) setEmail(user.email || "")
      const stageData = await getStages(supabase)
      setStages(stageData || [])
    }
    load()
  }, [])

  return (
    <>
      <Topbar title="Settings" />

      <div className="p-6 max-w-2xl space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Account</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Logged in as: <strong>{email}</strong></p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pipeline Stages</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {stages.map((stage) => (
              <div key={stage.id} className="flex items-center gap-3 py-1">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: stage.color || "#6366f1" }}
                />
                <span className="text-sm font-medium flex-1">{stage.name}</span>
                <span className="text-xs text-muted-foreground">{stage.stage_type}</span>
                <span className="text-xs text-muted-foreground">#{stage.position}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">About</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              PML Command v1.0 — Revenue Command Center for Paid Media Lab.
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              Database: Supabase. Run the migration in supabase/migrations/001_full_schema.sql to set up your database.
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
