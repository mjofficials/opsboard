'use client';

import { organizationLogo } from '@/lib/organizationLogo';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { ReadOnlyBanner } from '@/features/settings/components/ReadOnlyBanner';
import { useOrganization } from '@/features/settings/hooks/useOrganization';
import { UploadIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

export default function GeneralSettingsPage() {
  const { user } = useAuth();
  const isOwner = user?.role === 'OWNER';
  const isAdmin = user?.role === 'ADMIN';
  const isMember = user?.role === 'MEMBER';
  const { organization, isLoading, updateOrganization, isUpdating, uploadLogo, isUploadingLogo } = useOrganization(
    user?.organizationId
  );

  // Unsaved name, tied to its organization so that switching discards it
  const [draft, setDraft] = useState<{ orgId: string; name: string } | null>(null);
  const name = (draft?.orgId === organization?.id ? draft?.name : undefined) ?? organization?.name ?? '';
  const isDirty = name.trim() !== '' && name !== organization?.name;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSave = async () => {
    const { error } = await updateOrganization({ name: name.trim() });
    if (error) {
      toast.error('Failed to save settings', { description: error });
    } else {
      toast.success('Settings saved');
      setDraft(null);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const { error } = await uploadLogo(file);
    if (error) {
      toast.error('Failed to upload logo', { description: error });
    } else {
      toast.success('Logo updated');
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">General</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your organization&apos;s profile and settings.
        </p>
      </div>

      {isMember && <ReadOnlyBanner />}

      {/* Avatar */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Organization Logo</CardTitle>
          <CardDescription>PNG, JPEG, GIF or WebP, up to 2 MB.</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center gap-4">
          <Avatar className="h-16 w-16">
            <AvatarImage src={organizationLogo(organization?.id, organization?.logoPath)} />
            <AvatarFallback className="text-lg font-semibold">
              {organization?.name?.split(" ").map((n) => n[0]).join("").toUpperCase()}
            </AvatarFallback>
          </Avatar>
          {(isAdmin || isOwner) && (
            <>
              <Button
                variant="outline"
                size="sm"
                isLoading={isUploadingLogo}
                onClick={() => fileInputRef.current?.click()}
              >
                {!isUploadingLogo && <UploadIcon className="h-4 w-4" />}
                Upload Logo
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp"
                className="hidden"
                onChange={handleAvatarUpload}
              />
            </>
          )}
        </CardContent>
      </Card>

      {/* Details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Organization Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="org-name">Name</Label>
            <Input
              id="org-name"
              value={name}
              onChange={(e) => organization && setDraft({ orgId: organization.id, name: e.target.value })}
              disabled={!isAdmin && !isOwner}
            />
          </div>
          {(isAdmin || isOwner) && (
            <>
              <div className="flex justify-end">
                <Button onClick={handleSave} disabled={!isDirty} isLoading={isUpdating}>
                  Save Changes
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
