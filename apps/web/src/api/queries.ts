import { isTerminalBountyStatus } from "@beatme/shared";
import { QueryClient, useQuery } from "@tanstack/react-query";

import { ApiError, api } from "./client.js";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Don't retry what the server refused on purpose.
      retry: (count, error) =>
        !(error instanceof ApiError && error.status > 0 && error.status < 500) && count < 2,
      refetchOnWindowFocus: true,
      staleTime: 2_000,
    },
  },
});

/** The signed-in user, or null when signed out. */
export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        return (await api("me")).me;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: 30_000,
  });
}

export function useWallet(enabled = true) {
  return useQuery({
    queryKey: ["wallet"],
    queryFn: () => api("wallet"),
    enabled,
    refetchInterval: 5_000,
  });
}

/** The deposit address; while the deposit screen is open it is checked every 10 seconds. */
export function useDeposit(open: boolean) {
  return useQuery({
    queryKey: ["deposit"],
    queryFn: async () => (await api("deposit")).deposit,
    enabled: open,
    refetchInterval: open ? 10_000 : false,
  });
}

export function useOpenBounties() {
  return useQuery({
    queryKey: ["bounties", "open"],
    queryFn: async () => (await api("openBounties")).bounties,
    refetchInterval: 5_000,
  });
}

export function useMyBounties() {
  return useQuery({
    queryKey: ["bounties", "mine"],
    queryFn: async () => (await api("myBounties")).bounties,
    refetchInterval: 5_000,
  });
}

export function useBounty(id: string) {
  return useQuery({
    queryKey: ["bounty", id],
    enabled: id !== "",
    queryFn: async () => (await api("getBounty", { params: { id } })).bounty,
    // Poll while it can still change.
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status && isTerminalBountyStatus(status) ? false : 2_000;
    },
  });
}

export function useMyStats() {
  return useQuery({
    queryKey: ["stats"],
    queryFn: async () => (await api("myStats")).stats,
    staleTime: 10_000,
  });
}
