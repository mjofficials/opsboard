export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';

export interface User {
    id: string;
    name: string;
    email: string;
    status: UserStatus;
    role: string;
    createdAt: string;
    updatedAt: string;
}

export interface UsersState {
    items: User[];
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
}