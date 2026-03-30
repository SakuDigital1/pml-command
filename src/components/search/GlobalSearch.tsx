"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import {
  CommandDialog,
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
} from "@/components/ui/command"
import { UserIcon, CheckSquareIcon, ClockIcon, SearchIcon } from "lucide-react"
import type { Lead, Task } from "@/lib/types/database"

type SearchResults = {
  leads: Pick<Lead, "id" | "name" | "company_name" | "email">[]
  tasks: Pick<Task, "id" | "title" | "task_type" | "status" | "lead_id">[]
}

const RECENT_SEARCHES_KEY = "pml-recent-searches"
const MAX_RECENT = 5

function getRecentSearches(): string[] {
  if (typeof window === "undefined") return []
  try {
    const stored = localStorage.getItem(RECENT_SEARCHES_KEY)
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

function saveRecentSearch(query: string) {
  if (!query.trim()) return
  const recent = getRecentSearches().filter((s) => s !== query)
  recent.unshift(query)
  localStorage.setItem(
    RECENT_SEARCHES_KEY,
    JSON.stringify(recent.slice(0, MAX_RECENT))
  )
}

export function GlobalSearch() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<SearchResults>({ leads: [], tasks: [] })
  const [recentSearches, setRecentSearches] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const supabaseRef = useRef(createClient())

  // Cmd+K / Ctrl+K listener
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((prev) => !prev)
      }
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [])

  // Load recent searches when dialog opens
  useEffect(() => {
    if (open) {
      setRecentSearches(getRecentSearches())
      setQuery("")
      setResults({ leads: [], tasks: [] })
    }
  }, [open])

  // Debounced search
  const search = useCallback(async (term: string) => {
    if (!term.trim()) {
      setResults({ leads: [], tasks: [] })
      setLoading(false)
      return
    }

    setLoading(true)
    const supabase = supabaseRef.current
    const pattern = `%${term}%`

    const [leadsRes, tasksRes] = await Promise.all([
      supabase
        .from("leads")
        .select("id, name, company_name, email")
        .or(`name.ilike.${pattern},company_name.ilike.${pattern},email.ilike.${pattern}`)
        .limit(6),
      supabase
        .from("tasks")
        .select("id, title, task_type, status, lead_id")
        .ilike("title", pattern)
        .eq("status", "pending")
        .limit(6),
    ])

    setResults({
      leads: (leadsRes.data as SearchResults["leads"]) ?? [],
      tasks: (tasksRes.data as SearchResults["tasks"]) ?? [],
    })
    setLoading(false)
  }, [])

  function handleQueryChange(value: string) {
    setQuery(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => search(value), 300)
  }

  function handleSelect(callback: () => void, searchTerm?: string) {
    if (searchTerm) saveRecentSearch(searchTerm)
    setOpen(false)
    callback()
  }

  const hasResults = results.leads.length > 0 || results.tasks.length > 0
  const showRecent = !query.trim() && recentSearches.length > 0
  const showEmpty = query.trim() && !loading && !hasResults

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      title="Global Search"
      description="Search leads, tasks, and more across PML Command"
      className="sm:max-w-lg"
    >
      <Command shouldFilter={false}>
        <CommandInput
          placeholder="Search leads, tasks..."
          value={query}
          onValueChange={handleQueryChange}
        />
        <CommandList>
          {showEmpty && (
            <CommandEmpty>
              <div className="flex flex-col items-center gap-1 py-2 text-muted-foreground">
                <SearchIcon className="size-5 opacity-40" />
                <span>No results for &quot;{query}&quot;</span>
              </div>
            </CommandEmpty>
          )}

          {/* Recent searches */}
          {showRecent && (
            <CommandGroup heading="Recent Searches">
              {recentSearches.map((term) => (
                <CommandItem
                  key={term}
                  value={`recent-${term}`}
                  onSelect={() => {
                    setQuery(term)
                    search(term)
                  }}
                >
                  <ClockIcon className="size-4 text-muted-foreground" />
                  <span>{term}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {/* No query, no recent */}
          {!query.trim() && recentSearches.length === 0 && (
            <div className="py-8 text-center text-sm text-muted-foreground">
              <SearchIcon className="mx-auto mb-2 size-5 opacity-40" />
              <p>Start typing to search leads and tasks</p>
              <p className="mt-1 text-xs opacity-60">
                <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium">
                  Cmd+K
                </kbd>{" "}
                to open anytime
              </p>
            </div>
          )}

          {/* Leads */}
          {results.leads.length > 0 && (
            <>
              <CommandGroup heading="Leads">
                {results.leads.map((lead) => (
                  <CommandItem
                    key={lead.id}
                    value={`lead-${lead.id}`}
                    onSelect={() =>
                      handleSelect(() => router.push(`/leads/${lead.id}`), query)
                    }
                  >
                    <UserIcon className="size-4 text-primary" />
                    <div className="flex flex-col">
                      <span className="font-medium">{lead.name}</span>
                      {(lead.company_name || lead.email) && (
                        <span className="text-xs text-muted-foreground">
                          {lead.company_name}
                          {lead.company_name && lead.email ? " — " : ""}
                          {lead.email}
                        </span>
                      )}
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
              {results.tasks.length > 0 && <CommandSeparator />}
            </>
          )}

          {/* Tasks */}
          {results.tasks.length > 0 && (
            <CommandGroup heading="Tasks">
              {results.tasks.map((task) => (
                <CommandItem
                  key={task.id}
                  value={`task-${task.id}`}
                  onSelect={() =>
                    handleSelect(() => router.push("/tasks"), query)
                  }
                >
                  <CheckSquareIcon className="size-4 text-gold" />
                  <div className="flex flex-col">
                    <span className="font-medium">{task.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {task.task_type.replace("_", " ")} — {task.status}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {/* Loading indicator */}
          {loading && (
            <div className="py-4 text-center text-xs text-muted-foreground">
              Searching...
            </div>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
