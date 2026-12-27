import { Spinner } from "@/components/ui/spinner"

export function Loading({ text = "Loading..." }: { text?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
      <Spinner />
      {text}
    </div>
  )
}
