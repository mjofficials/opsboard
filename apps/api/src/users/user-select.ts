/** Fields that are safe to embed in other resources. Never include the password hash. */
export const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
} as const;
