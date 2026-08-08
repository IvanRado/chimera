import type { CreateItem, InventoryItem } from './types'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    ...init,
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.detail ?? 'Something went wrong. Please try again.')
  }
  return response.status === 204 ? (undefined as T) : response.json()
}

export const api = {
  list: () => request<InventoryItem[]>('/inventory-items'),
  create: (item: CreateItem) => request<InventoryItem>('/inventory-items', { method: 'POST', body: JSON.stringify(item) }),
  updateQuantity: (id: string, quantity: number) => request<InventoryItem>(`/inventory-items/${id}/quantity`, { method: 'PATCH', body: JSON.stringify({ quantity }) }),
  remove: (id: string) => request<void>(`/inventory-items/${id}`, { method: 'DELETE' }),
}
