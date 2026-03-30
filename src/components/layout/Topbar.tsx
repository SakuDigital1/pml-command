"use client"

import { Plus, Search, LogOut } from "lucide-react"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"

interface TopbarProps {
  title: string
  onQuickCapture?: () => void
  onSearch?: () => void
}

export function Topbar({ title, onQuickCapture, onSearch }: TopbarProps) {
  const router = useRouter()

  const handleLogout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push("/login")
  }

  return (
    <header className="h-14 border-b border-border flex items-center justify-between px-6 bg-background/80 backdrop-blur-sm sticky top-0 z-10">
      <h1 className="text-lg font-heading font-semibold">{title}</h1>

      <div className="flex items-center gap-2">
        {onSearch && (
          <Button variant="ghost" size="sm" onClick={onSearch} className="text-muted-foreground">
            <Search className="h-4 w-4 mr-2" />
            <span className="text-xs">⌘K</span>
          </Button>
        )}

        {onQuickCapture && (
          <Button size="sm" onClick={onQuickCapture}>
            <Plus className="h-4 w-4 mr-1" />
            Quick Capture
          </Button>
        )}

        <Button variant="ghost" size="icon" onClick={handleLogout} className="text-muted-foreground ml-2">
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    </header>
  )
}
