import { queryOptions } from '@tanstack/react-query';
import { listGifts, listUsers, listWallets, userActivity } from './admin-data.functions';
import type { ListInput } from './phase2-schemas';

export const giftsQuery = (input: ListInput) => queryOptions({ queryKey: ['admin-gifts', input], queryFn: () => listGifts({ data: input }) });
export const usersQuery = (input: ListInput) => queryOptions({ queryKey: ['admin-users', input], queryFn: () => listUsers({ data: input }) });
export const walletsQuery = (input: ListInput) => queryOptions({ queryKey: ['admin-wallets', input], queryFn: () => listWallets({ data: input }) });
export const activityQuery = (userId: string) => queryOptions({ queryKey: ['admin-user-activity', userId], queryFn: () => userActivity({ data: { userId } }) });