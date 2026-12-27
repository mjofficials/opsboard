import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getApiErrorMessage } from '@/lib/api/getApiErrorMessage';
import { teamService } from '../services/teamService';
import { TeamMember } from '../types';
type TeamFilters = {
    status?: string;
    role?: string;
};

export const useTeams = (filters?: TeamFilters) => {
    const queryClient = useQueryClient();

    const {
        data: teams,
        isLoading,
        isError,
        error,
        refetch,
    } = useQuery<TeamMember[], Error>({
        queryKey: ['teams', filters],
        queryFn: () => teamService.getTeamMembers(filters),
    });

    const invalidateTeams = () => {
        queryClient.invalidateQueries({ queryKey: ['teams'] });
    };

    const addMutation = useMutation({
        mutationFn: (teamMemberData: Omit<TeamMember, 'id' | 'created_at' | 'updated_at'>) =>
            teamService.createTeamMember(teamMemberData),
        onSuccess: invalidateTeams,
    });

    const acceptMutation = useMutation({
        mutationFn: (id: string) => teamService.acceptTeamMember(id),
        onSuccess: invalidateTeams,
    });

    const rejectMutation = useMutation({
        mutationFn: (id: string) => teamService.rejectTeamMember(id),
        onSuccess: invalidateTeams,
    });

    const deleteMutation = useMutation({
        mutationFn: (id: string) => teamService.deleteTeamMember(id),
        onSuccess: () => {
            invalidateTeams();
            // They also leave the user list, and their work becomes unassigned
            ['users', 'tickets', 'projects'].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
        },
    });

    // Wrapping mutations to maintain the same API return format `{ error }`
    const addTeamMember = async (teamMemberData: Omit<TeamMember, 'id' | 'created_at' | 'updated_at'>) => {
        try {
            await addMutation.mutateAsync(teamMemberData);
            return { error: null };
        } catch (err: unknown) {
            return { error: getApiErrorMessage(err) };
        }
    };

    const deleteTeamMember = async (id: string) => {
        try {
            await deleteMutation.mutateAsync(id);
            return { error: null };
        } catch (err: unknown) {
            return { error: err instanceof Error ? err.message : String(err) };
        }
    };

    const acceptTeamMember = async (id: string) => {
        try {
            await acceptMutation.mutateAsync(id);
            return { error: null };
        } catch (err: unknown) {
            return { error: err instanceof Error ? err.message : String(err) };
        }
    };

    const rejectTeamMember = async (id: string) => {
        try {
            await rejectMutation.mutateAsync(id);
            return { error: null };
        } catch (err: unknown) {
            return { error: err instanceof Error ? err.message : String(err) };
        }
    };

    return {
        teams,
        isLoading,
        isError,
        error: error ? (error as Error).message : null,
        addTeamMember,
        deleteTeamMember,
        acceptTeamMember,
        rejectTeamMember,
        refreshTeams: refetch,
    };
};
