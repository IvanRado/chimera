import { describe, expect, it } from 'vitest'
import { filterItems, formatQuantity, type Filters } from './filters'
import type { InventoryItem } from './types'

const items: InventoryItem[] = [
  { uuid: '1', name: 'Whole milk', category: 'Dairy', quantity: 1, unit: 'LITRE', purchase_date: '2026-08-01T00:00:00Z', expiration_date: '2026-08-10T00:00:00Z', low_stock: false, near_expiry: true, expired: false },
  { uuid: '2', name: 'Red lentils', category: 'Dry Goods', quantity: 0, unit: 'GRAM', purchase_date: '2026-08-01T00:00:00Z', expiration_date: '2026-08-05T00:00:00Z', low_stock: true, near_expiry: false, expired: true },
  { uuid: '3', name: 'Apples', category: 'Fruits', quantity: 5, unit: 'EACH', purchase_date: '2026-08-01T00:00:00Z', expiration_date: '2026-08-20T00:00:00Z', low_stock: false, near_expiry: false, expired: false },
]
const defaults: Filters = { search: '', category: 'All categories', statuses: [] }

describe('filterItems', () => {
  it('combines category and text filters', () => expect(filterItems(items, { ...defaults, category: 'Dairy', search: 'milk' }).map((item) => item.name)).toEqual(['Whole milk']))
  it('matches any selected status', () => expect(filterItems(items, { ...defaults, statuses: ['near-expiry', 'expired'] }).map((item) => item.uuid)).toEqual(['1', '2']))
})
describe('formatQuantity', () => { it('keeps practical decimal quantities', () => expect(formatQuantity(1.5)).toBe('1.5')) })
