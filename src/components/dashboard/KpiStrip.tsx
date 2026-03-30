"use client"

import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Phone, TrendingUp, Users, DollarSign } from "lucide-react"

interface KpiStripProps {
  bookedCallsWeek: number
  bookedCallsMonth: number
  pipelineValue: number
  leadsAddedWeek: number
  weeklyTarget?: number
}

export function KpiStrip({
  bookedCallsWeek,
  bookedCallsMonth,
  pipelineValue,
  leadsAddedWeek,
  weeklyTarget = 5,
}: KpiStripProps) {
  const progressPercent = Math.min((bookedCallsWeek / weeklyTarget) * 100, 100)

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Primary KPI — Booked Calls This Week */}
      <Card className="p-4 border-primary/30 bg-primary/5">
        <div className="flex items-center gap-2 text-gold text-[10px] font-medium tracking-[0.15em] uppercase mb-1">
          <Phone className="h-3.5 w-3.5" />
          Calls Booked This Week
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight">{bookedCallsWeek}</span>
          <span className="text-sm text-muted-foreground">/ {weeklyTarget}</span>
        </div>
        <Progress value={progressPercent} className="mt-2 h-1.5" />
      </Card>

      {/* Booked Calls This Month */}
      <Card className="p-4">
        <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium mb-1">
          <TrendingUp className="h-3.5 w-3.5" />
          Calls This Month
        </div>
        <span className="text-2xl font-bold tracking-tight">{bookedCallsMonth}</span>
      </Card>

      {/* Pipeline Value */}
      <Card className="p-4">
        <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium mb-1">
          <DollarSign className="h-3.5 w-3.5" />
          Pipeline Value
        </div>
        <span className="text-2xl font-bold tracking-tight">
          ${pipelineValue.toLocaleString()}
        </span>
      </Card>

      {/* Leads Added This Week */}
      <Card className="p-4">
        <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium mb-1">
          <Users className="h-3.5 w-3.5" />
          Leads This Week
        </div>
        <span className="text-2xl font-bold tracking-tight">{leadsAddedWeek}</span>
      </Card>
    </div>
  )
}
