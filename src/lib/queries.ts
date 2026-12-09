import { queryOptions } from '@tanstack/react-query';
import { getMe, listMembers, listModerationLog, listNews, listNotifications } from './portal.functions';

export const meQuery = queryOptions({ queryKey: ['profiles', 'me'], queryFn: () => getMe() });
export const membersQuery = queryOptions({ queryKey: ['profiles', 'all'], queryFn: () => listMembers() });
export const notificationsQuery = queryOptions({ queryKey: ['notifications'], queryFn: () => listNotifications() });
export const newsQuery = queryOptions({ queryKey: ['news'], queryFn: () => listNews() });

export const RANK: Record<string, number> = {
  Student: 0,
  Journalist: 1,
  Liaison: 1,
  Administrator: 2,
  'Association President': 3,
};
export const ROLE_LIST = ['Student', 'Journalist', 'Liaison', 'Administrator', 'Association President'];

export function formatDate(iso: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export const logQuery = queryOptions({ queryKey: ['moderationLog'], queryFn: () => listModerationLog() });
