import { cn } from "@/lib/utils"

/** The Opsboard symbol: an O cut into board columns. Drawn in the theme's primary colour. */
export function LogoMark({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true" className={cn("size-8 shrink-0 text-primary", className)} {...props}>
      <path d="M5.85 42A28 28 0 0 0 20 57.3V42Z" />
      <path d="M24 31H40V58.83A28 28 0 0 1 24 58.83Z" />
      <path d="M44 20H57.3A28 28 0 0 1 44 57.3Z" />
      <path opacity=".5" d="M20 6.7A28 28 0 0 0 4.65 38H20Z" />
      <path opacity=".5" d="M24 5.17A28 28 0 0 1 40 5.17V27H24Z" />
      <path opacity=".5" d="M44 6.7A28 28 0 0 1 54.98 16H44Z" />
    </svg>
  )
}

/** The symbol with the name next to it. */
export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-3 text-3xl font-semibold tracking-tight", className)}>
      <LogoMark className="size-[1.4em]" />
      <span>Opsboard</span>
    </div>
  )
}
