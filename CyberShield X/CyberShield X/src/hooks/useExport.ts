import { useAction, useData } from './useData'
import type { Filters } from '../types/domain'
export function useExport() {
  const { adapter, mode } = useData()
  return useAction(async (filters: Filters) => {
    const blob = await adapter.exportIncidents(filters)
    const url = URL.createObjectURL(blob),
      link = document.createElement('a')
    link.href = url
    link.download = `cybershield-${mode}-incidents.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, 'Filtered incident CSV prepared for download.')
}
