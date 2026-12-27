import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getApiErrorMessage } from '@/lib/api/getApiErrorMessage';
import { useAuthStore } from '@/store/useAuthStore';
import { settingsService } from '../services/settingsService';
import { Organization } from '../types';

export const useOrganization = (orgId: string | undefined) => {
  const queryClient = useQueryClient();

  const {
    data: organization,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['organization', orgId],
    queryFn: () => settingsService.fetchOrganization(orgId!),
    enabled: !!orgId,
  });

  const updateSidebar = useAuthStore((state) => state.updateOrganization);

  const updateMutation = useMutation({
    mutationFn: (updates: Partial<Organization>) =>
      settingsService.updateOrganization(orgId!, updates),
    onSuccess: (updated) => {
      queryClient.setQueryData(['organization', orgId], updated);
      updateSidebar(updated.id, { name: updated.name });
    },
  });

  const logoMutation = useMutation({
    mutationFn: (file: File) => settingsService.uploadOrgAvatar(orgId!, file),
    onSuccess: (url) => {
      updateSidebar(orgId!, { logo_path: url });
      return queryClient.invalidateQueries({ queryKey: ['organization', orgId] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => settingsService.deleteOrganization(orgId!),
  });

  const updateOrganization = async (updates: Partial<Organization>) => {
    try {
      await updateMutation.mutateAsync(updates);
      return { error: null };
        } catch (err: unknown) {
            return { error: getApiErrorMessage(err) };
        }
  };

  const uploadLogo = async (file: File) => {
    try {
      await logoMutation.mutateAsync(file);
      return { error: null };
    } catch (err: unknown) {
      return { error: getApiErrorMessage(err) };
    }
  };

  const deleteOrganization = async () => {
    try {
      await deleteMutation.mutateAsync();
      return { error: null };
        } catch (err: unknown) {
            return { error: getApiErrorMessage(err) };
        }
  };

  return {
    organization,
    isLoading,
    isError,
    error: error ? (error as Error).message : null,
    updateOrganization,
    uploadLogo,
    deleteOrganization,
    isUploadingLogo: logoMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
};
