import { useUsers } from './useUsers';

export interface Assignee {
  id: string;
  name: string;
}

/** Select options cannot have an empty value, so "no assignee" needs its own. */
export const UNASSIGNED = 'UNASSIGNED';

export const toAssigneeId = (formValue: string) => (formValue === UNASSIGNED ? null : formValue);

/**
 * Active members who can work on tickets (viewers are read-only). The current assignee
 * is always listed, so opening a form never hides or changes an existing assignment.
 */
export const useAssigneeOptions = (current?: Assignee | null) => {
  const { users } = useUsers();

  const members: Assignee[] = (users ?? []).filter(
    (user) => user.role !== 'VIEWER' && user.status === 'ACTIVE' && user.id !== current?.id
  );

  return [
    { value: UNASSIGNED, label: 'Unassigned' },
    ...[...(current ? [current] : []), ...members].map(({ id, name }) => ({ value: id, label: name })),
  ];
};
