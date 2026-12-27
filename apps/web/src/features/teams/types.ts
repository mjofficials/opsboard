export type TeamMemberStatus = 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REJECTED';

export interface TeamMember {
    id: string;
    email: string;
    organizationId: string;
    role: string;
    status: TeamMemberStatus;
    created_at: string;
}

/** What the invite page can see before the person has logged in. */
export interface Invite {
    email: string;
    role: string;
    organizationName: string;
    hasAccount: boolean;
}

export interface TeamMembersState {
    items: TeamMember[];
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
}