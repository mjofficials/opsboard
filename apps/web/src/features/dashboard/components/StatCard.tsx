import type { LucideIcon } from "lucide-react"

import { Card, CardContent } from "@/components/ui/card"

interface StatCardProps {
  label: string
  value: number
  icon: LucideIcon
}

export function StatCard({ label, value, icon: Icon }: StatCardProps) {
  return (
    <Card className="py-5">
      <CardContent className="px-5">
        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          {label}
          <Icon className="size-4 shrink-0" aria-hidden />
        </div>
        <div className="mt-2 text-3xl font-semibold">{value.toLocaleString()}</div>
      </CardContent>
    </Card>
  )
}
