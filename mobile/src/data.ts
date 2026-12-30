import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request, type Data } from './api';
import { useSession } from './session';

export function useRead<T>(path: string | null, publicRead = false) {
  const { token, account } = useSession();
  return useQuery({
    queryKey: [publicRead ? 'public' : account?.id, path],
    queryFn: ({ signal }) => request<T>(path!, { signal, token: publicRead ? null : token }),
    enabled: Boolean(path && (publicRead || token))
  });
}

export function useAction<T = unknown>() {
  const { token, account } = useSession();
  const query = useQueryClient();
  return useMutation({
    mutationFn: (input: { path: string; method?: 'POST' | 'PATCH' | 'PUT' | 'DELETE'; body?: Data | FormData }) =>
      request<T>(input.path, { token, method: input.method || 'POST', body: input.body }),
    onSuccess: () => { void query.invalidateQueries({ queryKey: [account?.id] }); }
  });
}
