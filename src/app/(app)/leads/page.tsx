"use client"

import { useEffect, useState, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { getLeads } from "@/lib/services/leads"
import { getStages } from "@/lib/services/pipeline"
import { Topbar } from "@/components/layout/Topbar"
import { QuickCapture } from "@/components/dashboard/QuickCapture"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Search, Flame, Upload } from "lucide-react"
import { CsvImport } from "@/components/leads/CsvImport"
import Link from "next/link"
import type { Lead, PipelineStage, LeadSource } from "@/lib/types/database"
import { formatDistanceToNow } from "date-fns"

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

export default function LeadsPage() {
  const [leads, setLeads] = useState<(Lead & { pipeline_stage: PipelineStage })[]>([])
  const [stages, setStages] = useState<PipelineStage[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [stageFilter, setStageFilter] = useState<string>("all")
  const [sourceFilter, setSourceFilter] = useState<string>("all")
  const [quickCaptureOpen, setQuickCaptureOpen] = useState(false)
  const [csvImportOpen, setCsvImportOpen] = useState(false)
  const [userId, setUserId] = useState("")

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (user) setUserId(user.id)
      const [stageData, leadData] = await Promise.all([
        getStages(supabase),
        getLeads(supabase, {
          search: search || undefined,
          stage_id: stageFilter !== "all" ? stageFilter : undefined,
          source: sourceFilter !== "all" ? (sourceFilter as LeadSource) : undefined,
          limit: 100,
          order_by: "created_at",
          order_dir: "desc",
        }),
      ])
      setStages(stageData || [])
      setLeads((leadData.data || []) as (Lead & { pipeline_stage: PipelineStage })[])
      setTotal(leadData.count || 0)
    } catch (err) {
      console.error("Failed to load leads:", err)
    } finally {
      setLoading(false)
    }
  }, [search, stageFilter, sourceFilter])

  useEffect(() => {
    const debounce = setTimeout(loadData, 300)
    return () => clearTimeout(debounce)
  }, [loadData])

  return (
    <>
      <Topbar
        title="Leads"
        onQuickCapture={() => setQuickCaptureOpen(true)}
      />

      <div className="p-6 space-y-4 max-w-7xl">
        {/* Filters */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search leads..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <Select value={stageFilter} onValueChange={(v) => v && setStageFilter(v)}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="All Stages" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Stages</SelectItem>
              {stages.map((s) => (
                <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={sourceFilter} onValueChange={(v) => v && setSourceFilter(v)}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="All Sources" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Sources</SelectItem>
              {Object.entries(SOURCE_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button variant="outline" size="sm" onClick={() => setCsvImportOpen(true)}>
            <Upload className="h-3.5 w-3.5 mr-1.5" />
            Import CSV
          </Button>

          <Button onClick={() => setQuickCaptureOpen(true)} size="sm">
            + New Lead
          </Button>

          <span className="text-xs text-muted-foreground ml-auto">{total} leads</span>
        </div>

        {/* Lead Table */}
        {loading ? (
          <p className="text-muted-foreground text-center py-12 animate-pulse">Loading leads...</p>
        ) : leads.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-muted-foreground mb-4">No leads yet.</p>
            <Button onClick={() => setQuickCaptureOpen(true)}>Capture Your First Lead</Button>
          </div>
        ) : (
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left font-medium px-4 py-3">Name</th>
                  <th className="text-left font-medium px-4 py-3">Company</th>
                  <th className="text-left font-medium px-4 py-3">Stage</th>
                  <th className="text-left font-medium px-4 py-3">Score</th>
                  <th className="text-left font-medium px-4 py-3">Source</th>
                  <th className="text-left font-medium px-4 py-3">Follow-Up</th>
                  <th className="text-left font-medium px-4 py-3">Added</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => {
                  const isOverdue = lead.next_follow_up_at && new Date(lead.next_follow_up_at) < new Date()
                  return (
                    <tr key={lead.id} className="border-b hover:bg-accent/30 transition-colors">
                      <td className="px-4 py-3">
                        <Link
                          href={`/leads/${lead.id}`}
                          className="font-medium hover:underline flex items-center gap-1.5"
                        >
                          {lead.is_hot && <Flame className="h-3 w-3 text-orange-500" />}
                          {lead.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{lead.company_name || "—"}</td>
                      <td className="px-4 py-3">
                        <Badge
                          variant="outline"
                          className="text-[10px]"
                          style={{ borderColor: lead.pipeline_stage?.color || undefined, color: lead.pipeline_stage?.color || undefined }}
                        >
                          {lead.pipeline_stage?.name}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="secondary" className="text-[10px]">{lead.score}</Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">
                        {SOURCE_LABELS[lead.source] || lead.source}
                      </td>
                      <td className="px-4 py-3">
                        {lead.next_follow_up_at ? (
                          <span className={`text-xs ${isOverdue ? "text-red-500 font-medium" : "text-muted-foreground"}`}>
                            {formatDistanceToNow(new Date(lead.next_follow_up_at), { addSuffix: true })}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(lead.created_at), { addSuffix: true })}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <QuickCapture
        open={quickCaptureOpen}
        onOpenChange={setQuickCaptureOpen}
        onLeadCreated={loadData}
      />

      {userId && stages.length > 0 && (
        <CsvImport
          open={csvImportOpen}
          onOpenChange={setCsvImportOpen}
          userId={userId}
          defaultStageId={stages.find(s => s.name === "New Lead")?.id || stages[0].id}
          onImportComplete={loadData}
        />
      )}
    </>
  )
}
