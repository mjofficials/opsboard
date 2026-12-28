'use client';

import { Folder, LayoutDashboard, Settings2, User, Users } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import * as React from 'react';

import { NavMain } from '@/components/nav-main';
import { TeamSwitcher } from '@/components/team-switcher';
import { Sidebar, SidebarContent, SidebarHeader, SidebarRail } from '@/components/ui/sidebar';
import { organizationLogo } from '@/lib/organizationLogo';

const sidebarData = {
  navMain: [
    {
      title: 'Dashboard',
      url: '/dashboard',
      icon: LayoutDashboard,
    },
    {
      title: 'Users',
      url: '/users',
      icon: User,
    },
    {
      title: 'Projects',
      url: '/projects',
      icon: Folder,
    },
    {
      title: 'Teams',
      url: '/teams',
      icon: Users,
    },
    {
      title: 'Settings',
      url: '/settings',
      icon: Settings2,
    },
  ],
  teams: [],
};

import { useAuthStore } from '@/store/useAuthStore';

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, setActiveOrganization } = useAuthStore();

  const userTeams = React.useMemo(() => {
    const organizations = user?.organizations;
    if (!organizations?.length) return sidebarData.teams;
    return organizations.map((org) => {
      // Handle both flat response (from login API) and nested response (from me API)
      const typedOrg = org as unknown as { name?: string; logo_path?: string | null; organization?: { name: string; logo_path?: string | null } };
      const nestedOrg = typedOrg.organization || org.organizations;
      return {
        name: typedOrg.name || nestedOrg?.name || 'Unknown Organization',
        logo: organizationLogo(org.organizationId, typedOrg.logo_path || nestedOrg?.logo_path),
        id: org.organizationId,
        role: org.role,
      };
    });
  }, [user?.organizations]);

  const activeTeam = React.useMemo(() => {
    return userTeams.find((t) => t.id === user?.organizationId) || userTeams[0];
  }, [user?.organizationId, userTeams]);

  const handleTeamChange = (teamId: string) => {
    if (teamId === user?.organizationId) return;
    setActiveOrganization(teamId);

    // Leave pages that don't exist, or aren't allowed, in the new organization
    const role = userTeams.find((t) => t.id === teamId)?.role;
    const isAdminOrOwner = role === 'ADMIN' || role === 'OWNER';
    if (pathname.startsWith('/projects/')) {
      router.push('/projects');
    } else if (!isAdminOrOwner && ['/users', '/teams', '/settings/billing'].some((path) => pathname.startsWith(path))) {
      router.push('/dashboard');
    } else if (role !== 'OWNER' && pathname.startsWith('/settings/danger-zone')) {
      router.push('/settings/general');
    }

    // Drop everything cached for the previous organization and reload what is on screen
    queryClient.resetQueries();
  };

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <TeamSwitcher teams={userTeams} activeTeam={activeTeam} onTeamChange={handleTeamChange} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain
          items={sidebarData.navMain
            .filter((item) => {
              if (item.title === 'Users' || item.title === 'Teams') {
                return user?.role === 'ADMIN' || user?.role === 'OWNER';
              }
              return true;
            })
            .map((item) => ({
              ...item,
              isActive: pathname === item.url || pathname.startsWith(item.url + '/'),
            }))}
        />
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
