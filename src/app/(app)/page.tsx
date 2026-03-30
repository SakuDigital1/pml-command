"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { getDashboardKPIs } from "@/lib/services/dashboard"
import { getTodayTasks } from "@/lib/services/tasks"
import { getHotLeads, getOverdueFollowUps } from "@/lib/services/leads"
import { getRecentActivity } from "@/lib/services/conversations"
import { toast } from "sonner"
import { RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Topbar } from "@/components/layout/Topbar"
import { KpiStrip } from "@/components/dashboard/KpiStrip"
import { ActionQueue } from "@/components/dashboard/ActionQueue"
import { OverdueFollowUps } from "@/components/dashboard/OverdueFollowUps"
import { HotLeads } from "@/components/dashboard/HotLeads"
import { PipelineSnapshot } from "@/components/dashboard/PipelineSnapshot"
import { RecentActivity } from "@/components/dashboard/RecentActivity"
import { QuickCapture } from "@/components/dashboard/QuickCapture"

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return "Good morning"
  if (hour < 18) return "Good afternoon"
  return "Good evening"
}

function formatTimestamp(date: Date): string {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
}

export default function CommandCenter() {
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [quickCaptureOpen, setQuickCaptureOpen] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const welcomeShown = useRef(false)
  const [data, setData] = useState<{
    kpi: { booked_calls_week: number; booked_calls_month: number; pipeline_value: number; leads_added_week: number }
    pipeline_summary: { stage_id: string; name: string; color: string; count: number; value: number; position: number }[]
    tasks: Awaited<ReturnType<typeof getTodayTasks>>
    hotLeads: Awaited<ReturnType<typeof getHotLeads>>
    overdueLeads: Awaited<ReturnType<typeof getOverdueFollowUps>>
    recentActivity: Awaited<ReturnType<typeof getRecentActivity>>
  } | null>(null)

  const loadData = useCallback(async () => {
    try {
      const supabase = createClient()
      const [dashboard, tasks, hotLeads, overdueLeads, recentActivity] = await Promise.all([
        getDashboardKPIs(supabase),
        getTodayTasks(supabase),
        getHotLeads(supabase),
        getOverdueFollowUps(supabase),
        getRecentActivity(supabase),
      ])

      const loadedData = {
        ...dashboard,
        tasks,
        hotLeads: hotLeads as Awaited<ReturnType<typeof getHotLeads>>,
        overdueLeads: overdueLeads as Awaited<ReturnType<typeof getOverdueFollowUps>>,
        recentActivity: recentActivity as Awaited<ReturnType<typeof getRecentActivity>>,
      }

      setData(loadedData)
      setLastUpdated(new Date())

      // Show welcome toast once per session
      if (!welcomeShown.current && !sessionStorage.getItem("pml_welcome_shown")) {
        welcomeShown.current = true
        sessionStorage.setItem("pml_welcome_shown", "1")

        const { data: { user } } = await supabase.auth.getUser()
        const name = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "there"
        const taskCount = tasks?.length ?? 0
        const overdueCount = overdueLeads?.length ?? 0
        const hotCount = hotLeads?.length ?? 0

        toast(
          `${getGreeting()}, ${name}! You have ${taskCount} task${taskCount !== 1 ? "s" : ""} today, ${overdueCount} overdue follow-up${overdueCount !== 1 ? "s" : ""}, and ${hotCount} hot lead${hotCount !== 1 ? "s" : ""}.`
        )
      }
    } catch (err) {
      console.error("Failed to load dashboard:", err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  const handleRefresh = useCallback(() => {
    setRefreshing(true)
    loadData()
  }, [loadData])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Keyboard shortcut: Cmd+N for quick capture
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "n") {
        e.preventDefault()
        setQuickCaptureOpen(true)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])

  return (
    <>
      <Topbar
        title="Command Center"
        onQuickCapture={() => setQuickCaptureOpen(true)}
      />

      <div className="p-6 space-y-6 max-w-7xl">
        {/* Last updated + Refresh */}
        {lastUpdated && !loading && (
          <div className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
            <span>Last updated {formatTimestamp(lastUpdated)}</span>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={handleRefresh}
              disabled={refreshing}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </Button>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <p className="text-muted-foreground animate-pulse">Loading command center...</p>
          </div>
        ) : data ? (
          <>
            {/* KPI Strip */}
            <KpiStrip
              bookedCallsWeek={data.kpi.booked_calls_week}
              bookedCallsMonth={data.kpi.booked_calls_month}
              pipelineValue={data.kpi.pipeline_value}
              leadsAddedWeek={data.kpi.leads_added_week}
            />

            {/* Two column layout */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left column — Primary actions */}
              <div className="lg:col-span-2 space-y-6">
                <ActionQueue tasks={data.tasks} onTaskUpdated={loadData} />
                <OverdueFollowUps leads={data.overdueLeads} />
                <HotLeads leads={data.hotLeads} />
              </div>

              {/* Right column — Context */}
              <div className="space-y-6">
                <PipelineSnapshot stages={data.pipeline_summary} />
                <RecentActivity entries={data.recentActivity} />
              </div>
            </div>
          </>
        ) : (
          <p className="text-muted-foreground text-center">Failed to load data.</p>
        )}
      </div>

      <QuickCapture
        open={quickCaptureOpen}
        onOpenChange={setQuickCaptureOpen}
        onLeadCreated={loadData}
      />
    </>
  )
}
