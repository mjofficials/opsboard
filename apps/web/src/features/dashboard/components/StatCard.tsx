import type { LucideIcon } from "lucide-react"

import { Card, CardContent } from "@/components/ui/card"

interface StatCardProps {
  label: string
  value: number
  icon: LucideIcon
}

export function StatCard({ label, value, icon: Icon }: StatCardProps) {
  return (
    <Card className="group py-5 transition-[color,background-color,border-color,box-shadow] duration-300 ease-out hover:border-transparent hover:bg-primary hover:text-primary-foreground hover:shadow-[0_8px_28px_rgb(70_40_150/25%),inset_0_1px_0_transparent] dark:hover:bg-[#3b2a78] dark:hover:text-foreground">
      <CardContent className="px-5">
        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground transition-colors duration-300 ease-out group-hover:text-primary-foreground dark:group-hover:text-foreground">
          {label}
          <Icon className="size-4 shrink-0" aria-hidden />
        </div>
        <div className="mt-2 text-3xl font-semibold">{value.toLocaleString()}</div>
      </CardContent>
    </Card>
  )
}
