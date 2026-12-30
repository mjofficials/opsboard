'use client';

import { useAuth } from '@/features/auth/hooks/useAuth';
import { SettingsSidebar } from '@/features/settings/components/SettingsSidebar';

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const isOwner = user?.role === 'OWNER';
  const isAdmin = user?.role === 'ADMIN';
  const isMember = user?.role === 'MEMBER';

  return (
    <div className="flex flex-col gap-6 lg:h-full lg:flex-row lg:gap-8 lg:p-6">
      <SettingsSidebar isAdmin={isAdmin} isOwner={isOwner} isMember={isMember} />
      <div className="min-w-0 max-w-2xl lg:flex-1">
        {children}
      </div>
    </div>
  );
}
