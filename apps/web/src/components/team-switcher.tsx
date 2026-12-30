'use client';

import { ChevronsUpDown, Plus } from 'lucide-react';
import { useState } from 'react';

import { AddOrganizationDialog } from '@/components/add-organization-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';

export function TeamSwitcher({
  teams,
  activeTeam,
  onTeamChange,
}: {
  teams: {
    id?: string;
    name: string;
    logo: string;
  }[];
  activeTeam?: {
    id?: string;
    name: string;
    logo: string;
  };
  onTeamChange?: (teamId: string) => void;
}) {
  const { isMobile, setOpenMobile } = useSidebar();
  const [isAddOpen, setIsAddOpen] = useState(false);

  if (!activeTeam) {
    return null;
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg text-sidebar-primary-foreground">
                <Avatar className="border-[1px] border-primary">
                  <AvatarImage src={activeTeam.logo} />
                  <AvatarFallback className="text-lg font-semibold">
                    {activeTeam?.name?.split(" ").map((n) => n[0]).join("").toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{activeTeam.name}</span>
              </div>
              <ChevronsUpDown className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            align="start"
            side={isMobile ? 'bottom' : 'right'}
            sideOffset={4}
          >
            <DropdownMenuLabel className="text-xs text-muted-foreground">Organizations</DropdownMenuLabel>
            {teams.map((team) => (
              <DropdownMenuItem
                key={team.id ?? team.name}
                onClick={() => {
                  if (onTeamChange && team.id) {
                    onTeamChange(team.id);
                    setOpenMobile(false);
                  }
                }}
                className="cursor-pointer gap-2 p-2"
              >
                <div className="flex size-6 items-center justify-center rounded-md border">
                  <Avatar>
                    <AvatarImage src={team.logo} />
                    <AvatarFallback className="text-lg font-semibold">
                      {team?.name?.split(" ").map((n) => n[0]).join("").toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </div>
                {team.name}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="cursor-pointer gap-2 p-2" onClick={() => setIsAddOpen(true)}>
              <div className="flex size-6 items-center justify-center rounded-md border bg-transparent">
                <Plus className="size-4" />
              </div>
              <span className="text-muted-foreground">Add organization</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <AddOrganizationDialog open={isAddOpen} onOpenChange={setIsAddOpen} />
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
