import { useApp, useServerPages, useServerQuery } from '@/state/app';

/**
 * How many approvals, transfers and batches wait for this person. Each number
 * is one the server gave or the length of its own list; counts from two
 * places are never added up. What is unknown or zero is undefined, and shows
 * nothing.
 */
export function useCounts(): { approvals?: number; transfers?: number; batches?: number } {
  const { api, access } = useApp();
  const approvals = useServerQuery(['approvals'], api.approvals, { enabled: access.approvals === true });
  const batches = useServerPages(['batches'], api.batches, 1, { enabled: access.quality_check === true });
  // `attention` answers only someone with the Overview (lead, 2026-12-19).
  const attention = useServerQuery(['attention'], api.attention, { enabled: access.owner_home === true && access.transfers === true });
  return {
    approvals: access.approvals ? approvals.data?.data.data.length || undefined : undefined,
    batches: access.quality_check ? batches.total || undefined : undefined,
    transfers: access.transfers ? attention.data?.data.data.find(item => item.id === 'transfers_ready')?.count || undefined : undefined,
  };
}
