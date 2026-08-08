import type { Category, InventoryItem } from './types'

export type StatusFilter = 'low-stock' | 'near-expiry' | 'expired'

export interface Filters {
  search: string
  category: Category | 'All categories'
  statuses: StatusFilter[]
}

export const initialFilters: Filters = { search: '', category: 'All categories', statuses: [] }

export function filterItems(items: InventoryItem[], filters: Filters): InventoryItem[] {
  const search = filters.search.trim().toLowerCase()
  return items.filter((item) => {
    const matchesSearch = !search || item.name.toLowerCase().includes(search)
    const matchesCategory = filters.category === 'All categories' || item.category === filters.category
    const matchesStatus = !filters.statuses.length || filters.statuses.some((status) =>
      status === 'low-stock' ? item.low_stock : status === 'near-expiry' ? item.near_expiry : item.expired,
    )
    return matchesSearch && matchesCategory && matchesStatus
  })
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
}

export function formatQuantity(quantity: number): string {
  return Number.isInteger(quantity) ? String(quantity) : quantity.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}
