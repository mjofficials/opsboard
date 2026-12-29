/** Whether any of the texts contains what was typed, ignoring case and outer spaces. */
export function matchesSearch(search: string, texts: (string | null | undefined)[]) {
  const wanted = search.trim().toLowerCase()
  return texts.some((text) => text?.toLowerCase().includes(wanted)) || !wanted
}
