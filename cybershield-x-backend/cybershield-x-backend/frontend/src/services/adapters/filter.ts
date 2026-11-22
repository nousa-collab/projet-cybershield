import type { Filters, PageResult } from '../../types/domain'

export function filterRecords<T extends object>(records: T[], filters: Filters = {}): T[] {
  return records
    .filter((item) => {
      const data = item as Record<string, unknown>
      const searchMatch =
        !filters.search || JSON.stringify(item).toLowerCase().includes(filters.search.toLowerCase())
      const fields = ['type', 'severity', 'status', 'ruleId', 'simulationId'] as const
      const fieldsMatch = fields.every((key) => !filters[key] || data[key] === filters[key])
      const timestamp = String(data.receivedAt ?? data.createdAt ?? '')
      return (
        searchMatch &&
        fieldsMatch &&
        (!filters.from || timestamp >= filters.from) &&
        (!filters.to || timestamp <= filters.to)
      )
    })
    .sort((a, b) => {
      const left = a as Record<string, unknown>,
        right = b as Record<string, unknown>
      if (filters.sort === 'score') return Number(right.score) - Number(left.score)
      return String(right.receivedAt ?? right.createdAt ?? '').localeCompare(
        String(left.receivedAt ?? left.createdAt ?? ''),
      )
    })
}
export function paginate<T>(items: T[], filters: Filters = {}): PageResult<T> {
  const page = Math.max(1, filters.page ?? 1),
    pageSize = Math.min(1000, Math.max(1, filters.pageSize ?? 20))
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    total: items.length,
    page,
    pageSize,
  }
}
export function csvCell(value: unknown) {
  let text = String(value ?? '')
  if (/^[\s]*[=+@\-\t\r]/.test(text)) text = "'" + text
  return '"' + text.replaceAll('"', '""') + '"'
}
export function incidentCsv(
  items: {
    id: string
    ruleId: string
    score: number
    severity: string
    status: string
    assignedTo: string | null
    createdAt: string
  }[],
) {
  const keys = ['id', 'ruleId', 'score', 'severity', 'status', 'assignedTo', 'createdAt'] as const
  return (
    '\uFEFF' +
    [keys.join(','), ...items.map((item) => keys.map((key) => csvCell(item[key])).join(','))].join(
      '\r\n',
    )
  )
}
