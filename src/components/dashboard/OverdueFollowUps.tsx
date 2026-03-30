"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { AlertTriangle } from "lucide-react"
import Link from "next/link"
import type { Lead, PipelineStage } from "@/lib/types/database"
import { formatDistanceToNow } from "date-fns"

type LeadWithStage = Lead & { pipeline_stage: PipelineStage }

interface OverdueFollowUpsProps {
  leads: LeadWithStage[]
}

export function OverdueFollowUps({ leads }: OverdueFollowUpsProps) {
  if (leads.length === 0) return null

  return (
    <Card className="border-red-500/20">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2 text-red-500">
          <AlertTriangle className="h-4 w-4" />
          Overdue Follow-Ups
          <Badge variant="destructive" className="ml-auto">{leads.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        {leads.slice(0, 10).map((lead) => {
          const daysOverdue = lead.next_follow_up_at
            ? formatDistanceToNow(new Date(lead.next_follow_up_at), { addSuffix: true })
            : ""
          return (
            <Link
              key={lead.id}
              href={`/leads/${lead.id}`}
              className="flex items-center gap-3 py-2 px-2 rounded-md hover:bg-accent/50"
            >
              <span className="text-sm font-medium truncate flex-1">{lead.name}</span>
              {lead.company_name && (
                <span className="text-xs text-muted-foreground truncate">{lead.company_name}</span>
              )}
              <Badge
                variant="outline"
                className="text-[10px] shrink-0"
                style={{ borderColor: lead.pipeline_stage?.color || undefined }}
              >
                {lead.pipeline_stage?.name}
              </Badge>
              <span className="text-xs text-red-500 shrink-0">{daysOverdue}</span>
            </Link>
          )
        })}
      </CardContent>
    </Card>
  )
}
