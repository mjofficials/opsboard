import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

interface BarListProps {
  title: string
  description: string
  emptyText: string
  items: { label: string; count: number }[]
}

/** Horizontal bar chart. Every bar shows its label and value as text, so it needs no legend or tooltip. */
export function BarList({ title, description, emptyText, items }: BarListProps) {
  const max = Math.max(...items.map((item) => item.count))

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {max === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{emptyText}</p>
        ) : (
          <ul className="space-y-3">
            {items.map(({ label, count }) => (
              <li key={label} className="flex items-center gap-3 text-sm">
                <span className="w-24 shrink-0 text-muted-foreground">{label}</span>
                {/* The right padding leaves room for the value beside the longest bar */}
                <div className="flex-1 border-l pr-12">
                  <div className="relative h-5" style={{ width: `${(count / max) * 100}%` }}>
                    <div className="h-full rounded-r-[4px] bg-violet-600 dark:bg-violet-500" />
                    <span className="absolute top-0 left-full pl-2 font-medium tabular-nums">{count.toLocaleString()}</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
