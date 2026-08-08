export const CATEGORIES = ['Fruits', 'Vegetables', 'Meat', 'Fish', 'Dairy', 'Grains', 'Dry Goods'] as const
export const UNITS = ['EACH', 'GRAM', 'KILOGRAM', 'POUNDS', 'LITRE', 'OUNCE'] as const

export type Category = (typeof CATEGORIES)[number]
export type Unit = (typeof UNITS)[number]

export interface InventoryItem {
  uuid: string
  name: string
  category: Category
  quantity: number
  unit: Unit
  purchase_date: string
  expiration_date: string
  low_stock: boolean
  near_expiry: boolean
  expired: boolean
}

export interface CreateItem {
  name: string
  category: Category
  quantity: number
  unit: Unit
  expiration_date?: string
}
