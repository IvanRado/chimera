import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

const item = { uuid: 'abc', name: 'Carrots', category: 'Vegetables', quantity: 2, unit: 'EACH', purchase_date: '2026-08-01T00:00:00Z', expiration_date: '2026-08-20T00:00:00Z', low_stock: false, near_expiry: false, expired: false }
beforeEach(() => { vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => [item] })) })

describe('App', () => {
  it('filters the visible inventory', async () => { const user = userEvent.setup(); render(<App />); expect(await screen.findByText('Carrots')).toBeInTheDocument(); await user.type(screen.getByLabelText('Search pantry'), 'milk'); expect(screen.getByText('No matching items.')).toBeInTheDocument() })
  it('opens the add item form', async () => { const user = userEvent.setup(); render(<App />); await user.click(screen.getByRole('button', { name: /add item/i })); expect(screen.getByRole('form', { name: 'Add pantry item' })).toBeInTheDocument() })
})
