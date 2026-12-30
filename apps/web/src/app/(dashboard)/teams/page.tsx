'use client';

import { NoTeamIllustration } from '@/components/brand/illustrations';
import { AppTable } from '@/components/common/AppTable';
import { Loading } from '@/components/common/Loading';
import { Button } from '@/components/ui/button';
import { useTeams } from '@/features/teams/hooks/useTeams';
import { TeamMember } from '@/features/teams/types';
import { ColumnDef } from '@tanstack/react-table';
import { UserPlusIcon } from 'lucide-react';
import { toast } from 'sonner';

import { useAuth } from '@/features/auth/hooks/useAuth';
import InviteModal, { InviteFormValues } from '@/features/teams/components/inviteModal';
import { useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatDate } from '@/lib/utils';

export default function TeamsPage() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('PENDING');
  const { teams, isLoading, isError, error, addTeamMember, deleteTeamMember } = useTeams({
    status: statusFilter === 'ALL' ? undefined : statusFilter,
  });

  const isAdminOrOwner = user?.role === 'ADMIN' || user?.role === 'OWNER';

  const columns: ColumnDef<TeamMember>[] = [
    {
      accessorKey: 'email',
      header: 'Email',
      meta: { className: 'max-lg:wrap-anywhere' },
    },
    {
      accessorKey: 'role',
      header: 'Role',
      meta: { className: 'max-md:hidden' },
      cell: ({ row }) => (
        <span className="capitalize px-2 py-1 rounded border text-xs bg-muted">
          {row.getValue('role')}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <span className="capitalize px-2 py-1 rounded border text-xs bg-muted">
          {row.getValue('status')}
        </span>
      ),
    },
    {
      accessorKey: 'createdAt',
      header: 'Created Date',
      meta: { className: 'max-lg:hidden' },
      cell: ({ row }) => formatDate(row.original.createdAt),
    },
    {
      id: 'inviteExpiresAt',
      header: 'Invite Expires',
      meta: { className: 'max-lg:hidden' },
      cell: ({ row: { original: { status, inviteExpiresAt } } }) =>
        inviteExpiresAt && (status === 'PENDING' || status === 'EXPIRED') ? formatDate(inviteExpiresAt) : '-',
    },
  ];

  const handleSubmit = async (data: InviteFormValues) => {
    const payload = {
      email: data.email,
      role: data.role,
      organizationId: user?.organizationId,
    };
    const { error } = await addTeamMember(payload as Omit<TeamMember, 'id' | 'createdAt'>);
    if (!error) {
      toast.success('Team member invited successfully');
    } else {
      toast.error('Failed to invite team member', { description: error });
    }
    setIsOpen(false);
  };

  const handleSendAgain = async ({ email, role }: TeamMember) => {
    const { error } = await addTeamMember({ email, role } as Omit<TeamMember, 'id' | 'createdAt'>);
    if (!error) {
      toast.success('Invitation sent again');
    } else {
      toast.error('Failed to send the invitation again', { description: error });
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await deleteTeamMember(id);
    if (!error) {
      toast.success('Team member deleted successfully');
    } else {
      toast.error('Failed to delete team member');
    }
  };

  if (isError) {
    toast.error('Failed to load team members', {
      description: error,
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">Team Members</h1>
        <div className="flex items-center gap-4 max-sm:w-full max-sm:gap-3">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-9 w-[180px] max-sm:min-w-0 max-sm:flex-1">
              <SelectValue placeholder="Select Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All</SelectItem>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="ACCEPTED">Accepted</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
              <SelectItem value="EXPIRED">Expired</SelectItem>
            </SelectContent>
          </Select>
          {isAdminOrOwner && (
            <Button onClick={() => setIsOpen(true)}>
              <UserPlusIcon className="h-4 w-4" />
              Invite Team Member
            </Button>
          )}
        </div>
      </div>

      {/* Invite Modal */}
      <InviteModal onSubmit={handleSubmit} isOpen={isOpen} setIsOpen={setIsOpen} />

      {isLoading ? (
        <Loading />
      ) : (
        <AppTable
          columns={columns}
          data={teams || []}
          empty={isError ? undefined : {
            illustration: <NoTeamIllustration />,
            text: statusFilter === 'ALL' ? 'No team members yet' : `No ${statusFilter.toLowerCase()} team members`,
          }}
          extraAction={{
            label: 'Send again',
            onClick: handleSendAgain,
            isShown: ({ status, role }) =>
              (status === 'EXPIRED' || status === 'REJECTED') && (user?.role === 'OWNER' || role !== 'OWNER'),
          }}
          handleDelete={isAdminOrOwner ? (args) => handleDelete(args.id) : undefined}
          canDelete={(row) => (user?.role === 'OWNER' || row.role !== 'OWNER') && row.userId !== user?.id}
        />
      )}
    </div>
  );
}
