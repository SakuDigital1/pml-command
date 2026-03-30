"use client"

import { useEffect, useState, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { getStages } from "@/lib/services/pipeline"
import { getLeadsByStage, updateLead } from "@/lib/services/leads"
import { addConversationEntry } from "@/lib/services/conversations"
import { createTask } from "@/lib/services/tasks"
import { Topbar } from "@/components/layout/Topbar"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Flame, DollarSign } from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"
import type { PipelineStage } from "@/lib/types/database"

interface PipelineLead {
  id: string
  name: string
  company_name: string | null
  score: number
  deal_value: number | null
  is_hot: boolean
  pipeline_stage_id: string
  source: string
  pipeline_stage: PipelineStage | null
}

export default function PipelinePage() {
  const [stages, setStages] = useState<PipelineStage[]>([])
  const [leads, setLeads] = useState<PipelineLead[]>([])
  const [loading, setLoading] = useState(true)
  const [draggedLead, setDraggedLead] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    try {
      const supabase = createClient()
      const [stageData, leadData] = await Promise.all([
        getStages(supabase),
        getLeadsByStage(supabase),
      ])
      setStages(stageData || [])
      setLeads((leadData || []) as unknown as PipelineLead[])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadData() }, [loadData])

  const handleDragStart = (leadId: string) => {
    setDraggedLead(leadId)
  }

  const handleDrop = async (stageId: string) => {
    if (!draggedLead) return
    const lead = leads.find(l => l.id === draggedLead)
    if (!lead || lead.pipeline_stage_id === stageId) {
      setDraggedLead(null)
      return
    }

    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const oldStage = stages.find(s => s.id === lead.pipeline_stage_id)
      const newStage = stages.find(s => s.id === stageId)

      await updateLead(supabase, lead.id, { pipeline_stage_id: stageId })
      await addConversationEntry(
        supabase, user.id, lead.id, "status_change",
        `Stage changed: ${oldStage?.name} → ${newStage?.name}`
      )

      if (newStage?.name === "Call Booked") {
        await createTask(supabase, user.id, {
          title: `Prep for call with ${lead.name}`,
          due_date: new Date().toISOString().split("T")[0],
          lead_id: lead.id,
          task_type: "call_prep",
          priority: "high",
        })
      }

      toast.success(`${lead.name} → ${newStage?.name}`)
      loadData()
    } catch {
      toast.error("Failed to move lead")
    } finally {
      setDraggedLead(null)
    }
  }

  if (loading) {
    return (
      <>
        <Topbar title="Pipeline" />
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground animate-pulse">Loading pipeline...</p>
        </div>
      </>
    )
  }

  return (
    <>
      <Topbar title="Pipeline" />

      <div className="p-6">
        <div className="flex gap-3 overflow-x-auto pb-4">
          {stages.map((stage) => {
            const stageLeads = leads.filter(l => l.pipeline_stage_id === stage.id)
            const totalValue = stageLeads.reduce((sum, l) => sum + (Number(l.deal_value) || 0), 0)

            return (
              <div
                key={stage.id}
                className="flex-shrink-0 w-64"
                onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move" }}
                onDrop={() => handleDrop(stage.id)}
              >
                {/* Stage header */}
                <div className="flex items-center gap-2 mb-3 px-1">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: stage.color || "#6366f1" }}
                  />
                  <span className="text-sm font-medium">{stage.name}</span>
                  <Badge variant="secondary" className="text-[10px] ml-auto">{stageLeads.length}</Badge>
                </div>

                {totalValue > 0 && (
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground mb-2 px-1">
                    <DollarSign className="h-3 w-3" />
                    ${totalValue.toLocaleString()}
                  </div>
                )}

                {/* Lead cards */}
                <ScrollArea className="h-[calc(100vh-200px)]">
                  <div className="space-y-2">
                    {stageLeads.map((lead) => (
                      <Link key={lead.id} href={`/leads/${lead.id}`}>
                        <Card
                          className="p-3 cursor-grab active:cursor-grabbing hover:bg-accent/50 transition-colors"
                          draggable
                          onDragStart={() => handleDragStart(lead.id)}
                        >
                          <div className="flex items-center gap-1.5 mb-1">
                            {lead.is_hot && <Flame className="h-3 w-3 text-orange-500" />}
                            <span className="text-sm font-medium truncate">{lead.name}</span>
                          </div>
                          {lead.company_name && (
                            <p className="text-xs text-muted-foreground truncate">{lead.company_name}</p>
                          )}
                          <div className="flex items-center gap-2 mt-2">
                            <Badge variant="secondary" className="text-[10px]">{lead.score}pts</Badge>
                            {lead.deal_value && (
                              <span className="text-[10px] text-muted-foreground">
                                ${Number(lead.deal_value).toLocaleString()}
                              </span>
                            )}
                          </div>
                        </Card>
                      </Link>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
