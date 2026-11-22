import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAdapter } from '../services/adapters'
import { useSession } from '../stores/session'
import { useUI } from '../stores/ui'
import type { DataAdapter, Filters } from '../types/domain'

export function useData() {
  const adapter = useAdapter(),
    mode = useSession((s) => s.mode),
    user = useSession((s) => s.user)
  return { adapter, mode, user, key: [mode, user?.id] }
}
export function useEvents(filters: Filters = {}) {
  const { adapter, key } = useData()
  return useQuery({ queryKey: [...key, 'events', filters], queryFn: () => adapter.events(filters) })
}
export function useIncidents(filters: Filters = {}) {
  const { adapter, key } = useData()
  return useQuery({
    queryKey: [...key, 'incidents', filters],
    queryFn: () => adapter.incidents(filters),
  })
}
export function useIncident(id: string) {
  const { adapter, key } = useData()
  return useQuery({ queryKey: [...key, 'incident', id], queryFn: () => adapter.incident(id) })
}
type CollectionName = 'simulations' | 'responses' | 'rules' | 'inventory' | 'audit' | 'health'
export function useCollection<K extends CollectionName>(name: K) {
  const { adapter, key } = useData()
  return useQuery<Awaited<ReturnType<DataAdapter[K]>>>({
    queryKey: [...key, name],
    queryFn: () => adapter[name]() as Promise<Awaited<ReturnType<DataAdapter[K]>>>,
  })
}
export function useAction<TInput, TResult>(
  action: (input: TInput) => Promise<TResult>,
  success?: string,
) {
  const client = useQueryClient(),
    toast = useUI((s) => s.toast),
    { key } = useData()
  return useMutation({
    mutationFn: action,
    retry: false,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: key })
      if (success) toast(success, 'info')
    },
    onError: (error) => {
      toast(error.message, 'error')
      void client.invalidateQueries({ queryKey: key })
    },
  })
}
