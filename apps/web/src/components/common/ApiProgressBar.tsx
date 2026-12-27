"use client"

import { useIsFetching, useIsMutating } from "@tanstack/react-query"

/** A thin moving bar at the top of the page while any API call is running. */
export function ApiProgressBar() {
  const isBusy = useIsFetching() + useIsMutating() > 0
  if (!isBusy) return null

  return (
    <div role="progressbar" aria-label="Loading" className="fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden">
      <div className="h-full w-1/3 animate-api-progress bg-violet-600 dark:bg-violet-500" />
    </div>
  )
}
