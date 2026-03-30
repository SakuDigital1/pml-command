"use client"

import { useEffect, useState, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { getCampaigns, createCampaign, updateCampaign } from "@/lib/services/campaigns"
import { Topbar } from "@/components/layout/Topbar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Send, Plus, Play, Pause, CheckCircle } from "lucide-react"
import { toast } from "sonner"
import type { Campaign, CampaignType, CampaignStatus } from "@/lib/types/database"

const STATUS_BADGES: Record<string, { color: string; icon: React.ElementType }> = {
  draft: { color: "bg-muted text-muted-foreground", icon: Send },
  active: { color: "bg-green-500/10 text-green-500", icon: Play },
  paused: { color: "bg-amber-500/10 text-amber-500", icon: Pause },
  completed: { color: "bg-blue-500/10 text-blue-500", icon: CheckCircle },
}

export default function OutboundPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [loading, setLoading] = useState(true)
  const [showNew, setShowNew] = useState(false)
  const [typeFilter, setTypeFilter] = useState<string>("all")

  // New campaign form
  const [name, setName] = useState("")
  const [type, setType] = useState<CampaignType>("outbound")
  const [description, setDescription] = useState("")
  const [angle, setAngle] = useState("")
  const [audience, setAudience] = useState("")

  // Inline metrics editing
  const [editingMetrics, setEditingMetrics] = useState<string | null>(null)
  const [metricsForm, setMetricsForm] = useState<Record<string, number>>({})

  const loadData = useCallback(async () => {
    try {
      const supabase = createClient()
      const data = await getCampaigns(supabase, {
        type: typeFilter !== "all" ? (typeFilter as CampaignType) : undefined,
      })
      setCampaigns(data || [])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [typeFilter])

  useEffect(() => { loadData() }, [loadData])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await createCampaign(supabase, user.id, {
        name,
        campaign_type: type,
        description: description || undefined,
        message_angle: angle || undefined,
        target_audience: audience || undefined,
      })
      toast.success("Campaign created")
      setName("")
      setDescription("")
      setAngle("")
      setAudience("")
      setShowNew(false)
      loadData()
    } catch {
      toast.error("Failed to create")
    }
  }

  const handleStatusChange = async (id: string, status: CampaignStatus) => {
    try {
      const supabase = createClient()
      await updateCampaign(supabase, id, { status })
      toast.success(`Status → ${status}`)
      loadData()
    } catch {
      toast.error("Failed")
    }
  }

  const handleSaveMetrics = async (id: string) => {
    try {
      const supabase = createClient()
      await updateCampaign(supabase, id, { metrics: metricsForm })
      toast.success("Metrics updated")
      setEditingMetrics(null)
      loadData()
    } catch {
      toast.error("Failed")
    }
  }

  return (
    <>
      <Topbar title="Outbound" />

      <div className="p-6 max-w-5xl space-y-4">
        <div className="flex items-center gap-3">
          <Select value={typeFilter} onValueChange={(v) => v && setTypeFilter(v)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="outbound">Outbound</SelectItem>
              <SelectItem value="linkedin_content">LinkedIn</SelectItem>
              <SelectItem value="lead_magnet">Lead Magnet</SelectItem>
              <SelectItem value="landing_page">Landing Page</SelectItem>
            </SelectContent>
          </Select>

          <Button size="sm" onClick={() => setShowNew(!showNew)}>
            <Plus className="h-3.5 w-3.5 mr-1" /> New Campaign
          </Button>

          <span className="text-xs text-muted-foreground ml-auto">{campaigns.length} campaigns</span>
        </div>

        {showNew && (
          <Card>
            <CardContent className="pt-4">
              <form onSubmit={handleCreate} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div><Label className="text-xs">Campaign Name *</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>
                  <div>
                    <Label className="text-xs">Type</Label>
                    <Select value={type} onValueChange={(v) => v && setType(v as CampaignType)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="outbound">Outbound</SelectItem>
                        <SelectItem value="linkedin_content">LinkedIn Content</SelectItem>
                        <SelectItem value="lead_magnet">Lead Magnet</SelectItem>
                        <SelectItem value="landing_page">Landing Page</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div><Label className="text-xs">Message Angle</Label><Input value={angle} onChange={(e) => setAngle(e.target.value)} placeholder="e.g. Your GA4 is lying to you" /></div>
                <div><Label className="text-xs">Target Audience</Label><Input value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="e.g. Ecommerce DTC, $5M-$50M" /></div>
                <div><Label className="text-xs">Description</Label><Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} /></div>
                <Button type="submit" size="sm" disabled={!name.trim()}>Create</Button>
              </form>
            </CardContent>
          </Card>
        )}

        {loading ? (
          <p className="text-muted-foreground text-center py-8 animate-pulse">Loading...</p>
        ) : campaigns.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">No campaigns yet.</p>
        ) : (
          <div className="space-y-3">
            {campaigns.map((campaign) => {
              const metrics = (campaign.metrics || {}) as Record<string, number>
              const statusInfo = STATUS_BADGES[campaign.status] || STATUS_BADGES.draft

              return (
                <Card key={campaign.id}>
                  <CardContent className="py-4 px-5">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="font-medium">{campaign.name}</span>
                      <Badge variant="outline" className="text-[10px]">{campaign.campaign_type.replace(/_/g, " ")}</Badge>
                      <Badge className={`text-[10px] ${statusInfo.color}`}>{campaign.status}</Badge>

                      <div className="ml-auto flex gap-1">
                        {campaign.status === "draft" && (
                          <Button size="sm" variant="outline" onClick={() => handleStatusChange(campaign.id, "active")}>
                            <Play className="h-3 w-3 mr-1" /> Activate
                          </Button>
                        )}
                        {campaign.status === "active" && (
                          <Button size="sm" variant="outline" onClick={() => handleStatusChange(campaign.id, "paused")}>
                            <Pause className="h-3 w-3 mr-1" /> Pause
                          </Button>
                        )}
                        {campaign.status === "paused" && (
                          <Button size="sm" variant="outline" onClick={() => handleStatusChange(campaign.id, "active")}>
                            <Play className="h-3 w-3 mr-1" /> Resume
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditingMetrics(editingMetrics === campaign.id ? null : campaign.id)
                            setMetricsForm(metrics)
                          }}
                        >
                          Update Metrics
                        </Button>
                      </div>
                    </div>

                    {campaign.message_angle && (
                      <p className="text-sm text-muted-foreground mb-1">Angle: {campaign.message_angle}</p>
                    )}
                    {campaign.target_audience && (
                      <p className="text-xs text-muted-foreground mb-2">Audience: {campaign.target_audience}</p>
                    )}

                    {/* Metrics display */}
                    <div className="flex gap-6 text-xs">
                      <Metric label="Sent" value={metrics.sent} />
                      <Metric label="Opened" value={metrics.opened} />
                      <Metric label="Replied" value={metrics.replied} />
                      <Metric label="Positive" value={metrics.positive} highlight />
                      <Metric label="Calls Booked" value={metrics.calls_booked} highlight />
                      {metrics.sent > 0 && (
                        <span className="text-muted-foreground">
                          Reply Rate: {((metrics.replied || 0) / metrics.sent * 100).toFixed(1)}%
                        </span>
                      )}
                    </div>

                    {/* Inline metrics editor */}
                    {editingMetrics === campaign.id && (
                      <div className="mt-3 pt-3 border-t border-border">
                        <div className="grid grid-cols-5 gap-2">
                          {["sent", "opened", "replied", "positive", "calls_booked"].map((key) => (
                            <div key={key}>
                              <Label className="text-[10px] capitalize">{key.replace(/_/g, " ")}</Label>
                              <Input
                                type="number"
                                value={metricsForm[key] || 0}
                                onChange={(e) => setMetricsForm({ ...metricsForm, [key]: Number(e.target.value) })}
                                className="h-8"
                              />
                            </div>
                          ))}
                        </div>
                        <Button size="sm" className="mt-2" onClick={() => handleSaveMetrics(campaign.id)}>Save Metrics</Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}

function Metric({ label, value, highlight }: { label: string; value?: number; highlight?: boolean }) {
  return (
    <span className={highlight && value ? "text-green-500" : "text-muted-foreground"}>
      {label}: <strong>{value || 0}</strong>
    </span>
  )
}
