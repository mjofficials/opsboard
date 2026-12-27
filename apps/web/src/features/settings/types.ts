export interface Organization {
  id: string;
  name: string;
  logoPath?: string | null;
  plan?: 'FREE' | 'PRO' | 'ENTERPRISE';
  billingEmail?: string | null;
  createdAt: string;
  updatedAt: string;
}
