const DEFAULT_LOGOS = 4

/** The uploaded logo, or one of the default ones. An organization always gets the same default. */
export function organizationLogo(id: string | undefined, uploaded?: string | null) {
  if (uploaded) return uploaded
  const sum = [...(id ?? "")].reduce((total, char) => total + char.charCodeAt(0), 0)
  return `/logos/organization-${(sum % DEFAULT_LOGOS) + 1}.svg`
}
