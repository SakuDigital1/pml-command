"use client"

import { useEffect, useState, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { getStages } from "@/lib/services/pipeline"
import { Topbar } from "@/components/layout/Topbar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import {
  GripVertical,
  Copy,
  Check,
  Download,
  Save,
  User,
  Webhook,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
} from "lucide-react"
import { toast } from "sonner"
import type { PipelineStage } from "@/lib/types/database"

const WEBHOOK_URL = "https://pml-command.vercel.app/api/webhooks/lead"

interface EditableStage {
  id: string
  name: string
  position: number
  stage_type: string
  description: string | null
  color: string | null
}

export default function SettingsPage() {
  const [stages, setStages] = useState<EditableStage[]>([])
  const [originalStages, setOriginalStages] = useState<EditableStage[]>([])
  const [email, setEmail] = useState("")
  const [displayName, setDisplayName] = useState("")
  const [originalDisplayName, setOriginalDisplayName] = useState("")
  const [saving, setSaving] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [copied, setCopied] = useState(false)
  const [stagesDirty, setStagesDirty] = useState(false)

  const supabase = createClient()

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        setEmail(user.email || "")
        const name = user.user_metadata?.display_name || ""
        setDisplayName(name)
        setOriginalDisplayName(name)
      }
      const stageData = await getStages(supabase)
      const mapped = (stageData || []).map((s: PipelineStage) => ({
        id: s.id,
        name: s.name,
        position: s.position,
        stage_type: s.stage_type,
        description: s.description,
        color: s.color,
      }))
      setStages(mapped)
      setOriginalStages(JSON.parse(JSON.stringify(mapped)))
    }
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Track stage changes
  useEffect(() => {
    setStagesDirty(JSON.stringify(stages) !== JSON.stringify(originalStages))
  }, [stages, originalStages])

  // --- Profile ---
  const handleSaveProfile = async () => {
    setSavingProfile(true)
    try {
      const { error } = await supabase.auth.updateUser({
        data: { display_name: displayName },
      })
      if (error) throw error
      setOriginalDisplayName(displayName)
      toast.success("Display name updated")
    } catch (err: unknown) {
      toast.error("Failed to save profile")
    } finally {
      setSavingProfile(false)
    }
  }

  // --- Pipeline Stage Editor ---
  const moveStage = (index: number, direction: "up" | "down") => {
    const newStages = [...stages]
    const swapIdx = direction === "up" ? index - 1 : index + 1
    if (swapIdx < 0 || swapIdx >= newStages.length) return

    // Swap positions
    const tempPos = newStages[index].position
    newStages[index].position = newStages[swapIdx].position
    newStages[swapIdx].position = tempPos

    // Swap array order
    ;[newStages[index], newStages[swapIdx]] = [newStages[swapIdx], newStages[index]]
    setStages(newStages)
  }

  const updateStageName = (index: number, name: string) => {
    const newStages = [...stages]
    newStages[index].name = name
    setStages(newStages)
  }

  const updateStageColor = (index: number, color: string) => {
    const newStages = [...stages]
    newStages[index].color = color
    setStages(newStages)
  }

  const handleSaveStages = async () => {
    setSaving(true)
    try {
      for (const stage of stages) {
        const { error } = await supabase
          .from("pipeline_stages")
          .update({
            name: stage.name,
            position: stage.position,
            color: stage.color,
          })
          .eq("id", stage.id)
        if (error) throw error
      }
      setOriginalStages(JSON.parse(JSON.stringify(stages)))
      toast.success("Pipeline stages saved")
    } catch (err: unknown) {
      toast.error("Failed to save stages")
    } finally {
      setSaving(false)
    }
  }

  // --- Webhook copy ---
  const handleCopyWebhook = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(WEBHOOK_URL)
      setCopied(true)
      toast.success("Webhook URL copied")
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Failed to copy")
    }
  }, [])

  // --- Export All Data ---
  const handleExportData = async () => {
    setExporting(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const [leadsRes, conversationsRes, tasksRes] = await Promise.all([
        supabase.from("leads").select("*").eq("user_id", user.id),
        supabase.from("conversation_entries").select("*").eq("user_id", user.id),
        supabase.from("tasks").select("*").eq("user_id", user.id),
      ])

      const exportPayload = {
        exported_at: new Date().toISOString(),
        leads: leadsRes.data || [],
        conversations: conversationsRes.data || [],
        tasks: tasksRes.data || [],
      }

      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
        type: "application/json",
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `pml-command-export-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      toast.success("Data exported successfully")
    } catch (err: unknown) {
      toast.error("Export failed")
    } finally {
      setExporting(false)
    }
  }

  const profileDirty = displayName !== originalDisplayName

  return (
    <>
      <Topbar title="Settings" />

      <div className="p-6 max-w-2xl space-y-6">
        {/* ── Profile ── */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <User className="h-4 w-4 text-[var(--gold)]" />
              Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-xs text-muted-foreground mb-1">Email</Label>
              <p className="text-sm font-medium">{email}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="display-name" className="text-xs text-muted-foreground">
                Display Name
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  id="display-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name"
                  className="max-w-xs"
                />
                <Button
                  size="sm"
                  onClick={handleSaveProfile}
                  disabled={!profileDirty || savingProfile}
                >
                  <Save className="h-3.5 w-3.5 mr-1" />
                  {savingProfile ? "Saving..." : "Save"}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ── Pipeline Stage Editor ── */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base font-heading">Pipeline Stages</CardTitle>
            {stagesDirty && (
              <Button size="sm" onClick={handleSaveStages} disabled={saving}>
                <Save className="h-3.5 w-3.5 mr-1" />
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-1">
            {stages.map((stage, idx) => (
              <div
                key={stage.id}
                className="flex items-center gap-2 py-1.5 px-2 rounded-md hover:bg-muted/50 group"
              >
                {/* Reorder buttons */}
                <div className="flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => moveStage(idx, "up")}
                    disabled={idx === 0}
                    className="text-muted-foreground hover:text-foreground disabled:opacity-25 transition-colors"
                    aria-label="Move up"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveStage(idx, "down")}
                    disabled={idx === stages.length - 1}
                    className="text-muted-foreground hover:text-foreground disabled:opacity-25 transition-colors"
                    aria-label="Move down"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                </div>

                {/* Drag handle (visual indicator) */}
                <GripVertical className="h-4 w-4 text-muted-foreground/50 shrink-0" />

                {/* Color picker */}
                <label className="relative shrink-0 cursor-pointer" aria-label="Stage color">
                  <span
                    className="block w-5 h-5 rounded-full border border-border"
                    style={{ backgroundColor: stage.color || "#6366f1" }}
                  />
                  <input
                    type="color"
                    value={stage.color || "#6366f1"}
                    onChange={(e) => updateStageColor(idx, e.target.value)}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </label>

                {/* Editable name */}
                <Input
                  value={stage.name}
                  onChange={(e) => updateStageName(idx, e.target.value)}
                  className="flex-1 h-7 text-sm"
                />

                {/* Stage type badge */}
                <Badge
                  variant="outline"
                  className="text-[10px] shrink-0 capitalize"
                >
                  {stage.stage_type}
                </Badge>

                {/* Position number */}
                <span className="text-xs text-muted-foreground w-5 text-right tabular-nums">
                  #{stage.position}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* ── Webhook Info ── */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <Webhook className="h-4 w-4 text-[var(--gold)]" />
              Webhook Integration
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Inbound Lead Webhook URL</Label>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-xs bg-muted px-3 py-2 rounded-md font-mono break-all select-all">
                  {WEBHOOK_URL}
                </code>
                <Button size="sm" variant="outline" onClick={handleCopyWebhook}>
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-green-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
            </div>

            <Separator />

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Bearer Token</Label>
              <div className="flex items-center gap-2">
                <code className="text-xs bg-muted px-3 py-2 rounded-md font-mono text-muted-foreground">
                  WEBHOOK_SECRET
                </code>
                <span className="text-xs text-muted-foreground">
                  Set in Vercel environment variables
                </span>
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <p className="text-sm font-medium">Connecting External Tools</p>

              <div className="space-y-2 text-xs text-muted-foreground">
                <div>
                  <p className="font-medium text-foreground mb-0.5">Calendly</p>
                  <p>
                    Go to Calendly &rarr; Integrations &rarr; Webhooks. Add the URL above.
                    Set the event to <code className="bg-muted px-1 rounded">invitee.created</code>.
                    Add the header{" "}
                    <code className="bg-muted px-1 rounded">Authorization: Bearer YOUR_WEBHOOK_SECRET</code>.
                  </p>
                </div>

                <div>
                  <p className="font-medium text-foreground mb-0.5">Typeform</p>
                  <p>
                    Go to your Typeform &rarr; Connect &rarr; Webhooks. Paste the URL above.
                    Typeform sends form responses as JSON. Map <code className="bg-muted px-1 rounded">name</code>,{" "}
                    <code className="bg-muted px-1 rounded">email</code>, and{" "}
                    <code className="bg-muted px-1 rounded">source</code> fields in the payload.
                    Add the Bearer token as a custom header.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ── Danger Zone ── */}
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="text-base font-heading flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-4 w-4" />
              Danger Zone
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Export All Data</p>
                <p className="text-xs text-muted-foreground">
                  Download leads, conversations, and tasks as JSON
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportData}
                disabled={exporting}
              >
                <Download className="h-3.5 w-3.5 mr-1" />
                {exporting ? "Exporting..." : "Export JSON"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* ── About ── */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-heading">About</CardTitle>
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
