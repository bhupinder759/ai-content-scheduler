import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import type { Business, Content, Dashboard, Post, User } from './types';

/** Publishing happens on the server, so screens that show a status ask again every few seconds. */
const LIVE = { refetchInterval: 5000 };

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: () => api<User>('GET', '/me') });
export const useBusiness = () =>
  useQuery({ queryKey: ['business'], queryFn: () => api<Business | null>('GET', '/business') });
export const useOptions = () =>
  useQuery({
    queryKey: ['options'],
    queryFn: () => api<{ categories: string[]; styles: string[] }>('GET', '/content/options'),
    staleTime: Infinity,
  });
export const useDashboard = () =>
  useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('GET', '/dashboard'), ...LIVE });
export const useContents = () =>
  useQuery({ queryKey: ['contents'], queryFn: () => api<{ items: Content[] }>('GET', '/content') });
export const useContent = (id: string) =>
  useQuery({ queryKey: ['content', id], queryFn: () => api<Content>('GET', `/content/${id}`) });
export const usePosts = (status: Post['status']) =>
  useQuery({
    queryKey: ['posts', status],
    queryFn: () => api<{ items: Post[] }>('GET', `/posts?status=${status}`),
    ...LIVE,
  });

/** A change on the server. Everything on screen is loaded again afterwards. */
export function useAction<Input = void, Result = unknown>(work: (input: Input) => Promise<Result>) {
  const queries = useQueryClient();
  return useMutation({ mutationFn: work, onSuccess: () => queries.invalidateQueries() });
}
