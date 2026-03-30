"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Flame } from "lucide-react"
import Link from "next/link"
import type { Lead, PipelineStage } from "@/lib/types/database"

type LeadWithStage = Lead & { pipeline_stage: PipelineStage }

interface HotLeadsProps {
  leads: LeadWithStage[]
}

const SOURCE_LABELS: Record<string, string> = {
  linkedin_comment: "LI Comment",
  linkedin_dm: "LI DM",
  linkedin_post: "LI Post",
  outbound_email: "Outbound",
  inbound_email: "Inbound",
  referral: "Referral",
  lead_magnet: "Lead Magnet",
  landing_page: "Landing Page",
  website: "Website",
  cold_call: "Cold Call",
  event: "Event",
  other: "Other",
}

export function HotLeads({ leads }: HotLeadsProps) {
  if (leads.length === 0) return null

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Flame className="h-4 w-4 text-orange-500" />
          Hot Leads
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        {leads.map((lead) => (
          <Link
            key={lead.id}
            href={`/leads/${lead.id}`}
            className="flex items-center gap-3 py-2 px-2 rounded-md hover:bg-accent/50"
          >
            <span className="text-sm font-medium truncate flex-1">{lead.name}</span>
            {lead.company_name && (
              <span className="text-xs text-muted-foreground truncate max-w-28">{lead.company_name}</span>
            )}
            <Badge variant="secondary" className="text-[10px] shrink-0">
              {lead.score}pts
            </Badge>
            <Badge
              variant="outline"
              className="text-[10px] shrink-0"
              style={{ borderColor: lead.pipeline_stage?.color || undefined }}
            >
              {lead.pipeline_stage?.name}
            </Badge>
            <span className="text-[10px] text-muted-foreground shrink-0">
              {SOURCE_LABELS[lead.source] || lead.source}
            </span>
          </Link>
        ))}
      </CardContent>
    </Card>
  )
}
