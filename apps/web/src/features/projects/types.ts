import type { Assignee } from '../users/hooks/useAssigneeOptions';

export type ProjectStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';

export interface Project {
    id: string;
    name: string;
    description?: string;
    status?: ProjectStatus;
    created_by?: string; // User ID
    organizationId: string; // Organization ID
    assigneeId?: string | null; // User ID
    assignee?: Assignee | null;
    createdAt: string;
    updatedAt: string;
}

export interface ProjectsState {
    items: Project[];
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
}