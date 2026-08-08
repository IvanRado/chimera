import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { api } from './api'
import { filterItems, formatDate, formatQuantity, initialFilters, type Filters, type StatusFilter } from './filters'
import { CATEGORIES, UNITS, type Category, type CreateItem, type InventoryItem, type Unit } from './types'

const emptyItem: CreateItem = { name: '', category: 'Fruits', quantity: 1, unit: 'EACH', expiration_date: '' }

function StatusPill({ item }: { item: InventoryItem }) {
  const statuses = [item.expired && ['Expired', 'danger'], item.near_expiry && ['Use soon', 'warning'], item.low_stock && ['Low stock', 'neutral']].filter(Boolean) as [string, string][]
  return statuses.length ? <div className="pills">{statuses.map(([label, tone]) => <span className={`pill ${tone}`} key={label}>{label}</span>)}</div> : <span className="ok">In stock</span>
}

function AddItemDialog({ onClose, onSave }: { onClose: () => void; onSave: (item: CreateItem) => Promise<void> }) {
  const [form, setForm] = useState<CreateItem>(emptyItem)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSaving(true); setError('')
    try { await onSave({ ...form, expiration_date: form.expiration_date ? new Date(`${form.expiration_date}T00:00:00`).toISOString() : undefined }); onClose() }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to add this item.') }
    finally { setSaving(false) }
  }

  return <div className="dialog-backdrop" role="presentation" onMouseDown={onClose}>
    <form className="dialog" onSubmit={submit} onMouseDown={(event) => event.stopPropagation()} aria-label="Add pantry item">
      <div className="dialog-heading"><div><p className="eyebrow">New purchase</p><h2>Add to pantry</h2></div><button type="button" className="icon-button" aria-label="Close" onClick={onClose}>×</button></div>
      <label>Item name<input autoFocus required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Honeycrisp apples" /></label>
      <div className="form-grid">
        <label>Category<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Category })}>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label>
        <label>Expires on<input type="date" value={form.expiration_date} onChange={(e) => setForm({ ...form, expiration_date: e.target.value })} /></label>
        <label>Quantity<input type="number" min="0" step="any" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} /></label>
        <label>Unit<select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value as Unit })}>{UNITS.map((unit) => <option key={unit}>{unit}</option>)}</select></label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button className="button" disabled={saving}>{saving ? 'Adding…' : 'Add item'}</button></div>
    </form>
  </div>
}

export default function App() {
  const [items, setItems] = useState<InventoryItem[]>([])
  const [filters, setFilters] = useState<Filters>(initialFilters)
  const [isAdding, setIsAdding] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const shownItems = useMemo(() => filterItems(items, filters), [items, filters])

  async function load() {
    setLoading(true); setError('')
    try { setItems(await api.list()) } catch (err) { setError(err instanceof Error ? err.message : 'Unable to load your pantry.') } finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])

  async function updateQuantity(item: InventoryItem, delta: number) {
    const quantity = Math.max(0, item.quantity + delta)
    setBusyId(item.uuid)
    try { const updated = await api.updateQuantity(item.uuid, quantity); setItems((current) => current.map((entry) => entry.uuid === item.uuid ? updated : entry)) }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to update quantity.') } finally { setBusyId(null) }
  }
  async function remove(item: InventoryItem) {
    setBusyId(item.uuid)
    try { await api.remove(item.uuid); setItems((current) => current.filter((entry) => entry.uuid !== item.uuid)) }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to remove item.') } finally { setBusyId(null) }
  }
  function toggleStatus(status: StatusFilter) { setFilters((current) => ({ ...current, statuses: current.statuses.includes(status) ? current.statuses.filter((value) => value !== status) : [...current.statuses, status] })) }

  return <main>
    <header className="topbar"><a className="brand" href="/" aria-label="Pantry Pal home"><span>p</span>Pantry Pal</a><button className="button" onClick={() => setIsAdding(true)}><b>+</b> Add item</button></header>
    <section className="hero"><p className="eyebrow">Your kitchen inventory</p><h1>Keep your pantry<br />in good company.</h1><p className="intro">A simple view of what you have, what needs using, and what is running low.</p></section>
    <section className="inventory" aria-labelledby="inventory-title">
      <div className="section-head"><div><h2 id="inventory-title">Inventory</h2><p>{items.length} {items.length === 1 ? 'item' : 'items'} on hand</p></div></div>
      <div className="filters">
        <label className="search"><span>⌕</span><input value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} placeholder="Search pantry" aria-label="Search pantry" /></label>
        <select aria-label="Filter by category" value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value as Filters['category'] })}><option>All categories</option>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select>
        <div className="status-filters" aria-label="Filter by status">{([['low-stock', 'Low stock'], ['near-expiry', 'Use soon'], ['expired', 'Expired']] as [StatusFilter, string][]).map(([status, label]) => <button key={status} className={filters.statuses.includes(status) ? 'filter active' : 'filter'} onClick={() => toggleStatus(status)}>{label}</button>)}</div>
      </div>
      {error && <div className="alert" role="alert">{error}<button onClick={() => void load()}>Try again</button></div>}
      <div className="table-wrap">
        <table><thead><tr><th>Item</th><th>Category</th><th>Quantity</th><th>Purchased</th><th>Expires</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{loading ? <tr><td colSpan={7} className="empty">Loading your pantry…</td></tr> : shownItems.length ? shownItems.map((item) => <tr key={item.uuid}>
            <td data-label="Item" className="item-name">{item.name}</td><td data-label="Category"><span className="category">{item.category}</span></td>
            <td data-label="Quantity"><div className="quantity"><button disabled={busyId === item.uuid || item.quantity === 0} onClick={() => void updateQuantity(item, -1)} aria-label={`Decrease ${item.name}`}>−</button><span>{formatQuantity(item.quantity)} {item.unit.toLowerCase()}</span><button disabled={busyId === item.uuid} onClick={() => void updateQuantity(item, 1)} aria-label={`Increase ${item.name}`}>+</button></div></td>
            <td data-label="Purchased">{formatDate(item.purchase_date)}</td><td data-label="Expires">{formatDate(item.expiration_date)}</td><td data-label="Status"><StatusPill item={item} /></td>
            <td className="actions"><button className="remove" disabled={busyId === item.uuid || (!item.expired && item.quantity !== 0)} title={item.expired || item.quantity === 0 ? 'Remove item' : 'Items can be removed when empty or expired'} aria-label={`Remove ${item.name}`} onClick={() => void remove(item)}>Remove</button></td>
          </tr>) : <tr><td colSpan={7} className="empty"><strong>No matching items.</strong><br />Try changing the filters or add something new.</td></tr>}</tbody>
        </table>
      </div>
    </section>
    {isAdding && <AddItemDialog onClose={() => setIsAdding(false)} onSave={async (item) => { const added = await api.create(item); setItems((current) => [added, ...current]) }} />}
  </main>
}
