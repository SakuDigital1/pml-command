"use client"

import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Upload, FileSpreadsheet, Check, AlertCircle } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import type { LeadSource } from "@/lib/types/database"
import { toast } from "sonner"

interface CsvImportProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  userId: string
  defaultStageId: string
  onImportComplete: () => void
}

interface CsvRow {
  [key: string]: string
}

interface ColumnMapping {
  name: string
  email: string
  phone: string
  company_name: string
  title: string
  linkedin_url: string
  source: string
  notes: string
  deal_value: string
}

const LEAD_FIELDS = [
  { key: "name", label: "Name", required: true },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "company_name", label: "Company" },
  { key: "title", label: "Job Title" },
  { key: "linkedin_url", label: "LinkedIn URL" },
  { key: "source", label: "Source" },
  { key: "notes", label: "Notes" },
  { key: "deal_value", label: "Deal Value" },
]

const VALID_SOURCES: LeadSource[] = [
  "linkedin_comment", "linkedin_dm", "linkedin_post",
  "outbound_email", "inbound_email", "referral",
  "lead_magnet", "landing_page", "website",
  "cold_call", "event", "other"
]

function parseCsv(text: string): CsvRow[] {
  const lines = text.split(/\r?\n/).filter(l => l.trim())
  if (lines.length < 2) return []

  const headers = lines[0].split(",").map(h => h.trim().replace(/^"|"$/g, ""))
  const rows: CsvRow[] = []

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || lines[i].split(",")
    const row: CsvRow = {}
    headers.forEach((h, idx) => {
      row[h] = (values[idx] || "").trim().replace(/^"|"$/g, "")
    })
    rows.push(row)
  }

  return rows
}

function autoMapColumns(csvHeaders: string[]): Partial<ColumnMapping> {
  const mapping: Partial<ColumnMapping> = {}
  const lowerHeaders = csvHeaders.map(h => h.toLowerCase())

  const patterns: Record<keyof ColumnMapping, string[]> = {
    name: ["name", "full name", "fullname", "contact", "first name", "firstname"],
    email: ["email", "e-mail", "email address"],
    phone: ["phone", "telephone", "mobile", "cell", "phone number"],
    company_name: ["company", "organization", "company name", "org"],
    title: ["title", "job title", "position", "role"],
    linkedin_url: ["linkedin", "linkedin url", "linkedin profile", "profile url"],
    source: ["source", "lead source", "channel", "origin"],
    notes: ["notes", "comments", "description", "message"],
    deal_value: ["deal value", "value", "revenue", "amount"],
  }

  for (const [field, keywords] of Object.entries(patterns)) {
    const idx = lowerHeaders.findIndex(h =>
      keywords.some(k => h.includes(k))
    )
    if (idx >= 0) {
      mapping[field as keyof ColumnMapping] = csvHeaders[idx]
    }
  }

  return mapping
}

export function CsvImport({ open, onOpenChange, userId, defaultStageId, onImportComplete }: CsvImportProps) {
  const [step, setStep] = useState<"upload" | "map" | "importing" | "done">("upload")
  const [csvData, setCsvData] = useState<CsvRow[]>([])
  const [csvHeaders, setCsvHeaders] = useState<string[]>([])
  const [mapping, setMapping] = useState<Partial<ColumnMapping>>({})
  const [importResults, setImportResults] = useState({ created: 0, skipped: 0, errors: 0 })
  const fileRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      const text = event.target?.result as string
      const rows = parseCsv(text)
      if (rows.length === 0) {
        toast.error("No data found in CSV")
        return
      }

      const headers = Object.keys(rows[0])
      setCsvData(rows)
      setCsvHeaders(headers)
      setMapping(autoMapColumns(headers))
      setStep("map")
    }
    reader.readAsText(file)
  }

  const handleImport = async () => {
    if (!mapping.name) {
      toast.error("Name column mapping is required")
      return
    }

    setStep("importing")
    const supabase = createClient()
    let created = 0
    let skipped = 0
    let errors = 0

    for (const row of csvData) {
      const name = row[mapping.name!]?.trim()
      if (!name) { skipped++; continue }

      const email = mapping.email ? row[mapping.email]?.trim() : undefined
      const rawSource = mapping.source ? row[mapping.source]?.trim()?.toLowerCase()?.replace(/\s+/g, "_") : "other"
      const source = VALID_SOURCES.includes(rawSource as LeadSource) ? rawSource as LeadSource : "other"

      try {
        // Check duplicate by email
        if (email) {
          const { data: existing } = await supabase
            .from("leads")
            .select("id")
            .eq("email", email)
            .limit(1)
          if (existing && existing.length > 0) { skipped++; continue }
        }

        const { error } = await supabase.from("leads").insert({
          user_id: userId,
          name,
          email: email || null,
          phone: mapping.phone ? row[mapping.phone]?.trim() || null : null,
          company_name: mapping.company_name ? row[mapping.company_name]?.trim() || null : null,
          title: mapping.title ? row[mapping.title]?.trim() || null : null,
          linkedin_url: mapping.linkedin_url ? row[mapping.linkedin_url]?.trim() || null : null,
          source,
          source_detail: "csv_import",
          pipeline_stage_id: defaultStageId,
          notes: mapping.notes ? row[mapping.notes]?.trim() || null : null,
          deal_value: mapping.deal_value ? parseFloat(row[mapping.deal_value]) || null : null,
          next_follow_up_at: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        })

        if (error) { errors++ } else { created++ }
      } catch {
        errors++
      }
    }

    setImportResults({ created, skipped, errors })
    setStep("done")
    if (created > 0) onImportComplete()
  }

  const handleClose = () => {
    onOpenChange(false)
    setTimeout(() => {
      setStep("upload")
      setCsvData([])
      setCsvHeaders([])
      setMapping({})
      setImportResults({ created: 0, skipped: 0, errors: 0 })
    }, 200)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading">Import Leads from CSV</DialogTitle>
          <DialogDescription>
            {step === "upload" && "Upload a CSV file with your leads. Works with LinkedIn Sales Nav exports."}
            {step === "map" && `Found ${csvData.length} rows. Map your columns to lead fields.`}
            {step === "importing" && "Importing leads..."}
            {step === "done" && "Import complete!"}
          </DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <div className="space-y-4">
            <div
              className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 transition-colors"
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="h-8 w-8 mx-auto mb-3 text-muted-foreground" />
              <p className="text-sm font-medium">Click to upload CSV</p>
              <p className="text-xs text-muted-foreground mt-1">
                Supports LinkedIn Sales Nav, HubSpot, and generic CSV exports
              </p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.txt"
              className="hidden"
              onChange={handleFileSelect}
            />
          </div>
        )}

        {step === "map" && (
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {LEAD_FIELDS.map(field => (
              <div key={field.key} className="flex items-center justify-between gap-3">
                <label className="text-sm font-medium min-w-[100px]">
                  {field.label}
                  {field.required && <span className="text-destructive ml-0.5">*</span>}
                </label>
                <Select
                  value={mapping[field.key as keyof ColumnMapping] || ""}
                  onValueChange={(v) => v && setMapping(m => ({ ...m, [field.key]: v === "_none_" ? undefined : v }))}
                >
                  <SelectTrigger className="w-[200px]">
                    <SelectValue placeholder="Select column" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none_">-- Skip --</SelectItem>
                    {csvHeaders.map(h => (
                      <SelectItem key={h} value={h}>{h}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}

            <div className="pt-3 border-t">
              <p className="text-xs text-muted-foreground mb-3">
                Preview: first row → Name: &quot;{mapping.name ? csvData[0]?.[mapping.name] : "—"}&quot;
                {mapping.email && `, Email: "${csvData[0]?.[mapping.email]}"`}
                {mapping.company_name && `, Company: "${csvData[0]?.[mapping.company_name]}"`}
              </p>
              <Button onClick={handleImport} className="w-full" disabled={!mapping.name}>
                <FileSpreadsheet className="h-4 w-4 mr-2" />
                Import {csvData.length} Leads
              </Button>
            </div>
          </div>
        )}

        {step === "importing" && (
          <div className="py-8 text-center">
            <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">Importing leads...</p>
          </div>
        )}

        {step === "done" && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-lg bg-primary/10">
                <Check className="h-5 w-5 mx-auto mb-1 text-primary" />
                <p className="text-2xl font-bold">{importResults.created}</p>
                <p className="text-xs text-muted-foreground">Created</p>
              </div>
              <div className="p-3 rounded-lg bg-muted">
                <AlertCircle className="h-5 w-5 mx-auto mb-1 text-muted-foreground" />
                <p className="text-2xl font-bold">{importResults.skipped}</p>
                <p className="text-xs text-muted-foreground">Skipped</p>
              </div>
              <div className="p-3 rounded-lg bg-destructive/10">
                <AlertCircle className="h-5 w-5 mx-auto mb-1 text-destructive" />
                <p className="text-2xl font-bold">{importResults.errors}</p>
                <p className="text-xs text-muted-foreground">Errors</p>
              </div>
            </div>
            <Button onClick={handleClose} className="w-full">Done</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
