import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import App from './App'

const fetchMock = vi.fn()
vi.stubGlobal('fetch', fetchMock)

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))

beforeEach(() => { fetchMock.mockReset() })

it('loads the latest session and adds an exercise', async () => {
  fetchMock.mockResolvedValueOnce(json({ date: '2026-08-04', exercises: [{ uuid: 'a1', name: 'Deadlift', weight: '100.00', unit: 'KG', date: '2026-08-04', reps: 5 }] }))
  fetchMock.mockResolvedValueOnce(json({ uuid: 'a2', name: 'Row', weight: '45.00', unit: 'KG', date: '2026-08-04', reps: 10 }, 201))
  const user = userEvent.setup()
  render(<App />)
  expect(await screen.findByText('Deadlift')).toBeInTheDocument()
  await user.type(screen.getByLabelText('Exercise name'), 'Row')
  await user.type(screen.getByLabelText('Weight'), '45')
  await user.type(screen.getByLabelText('Reps'), '10')
  await user.selectOptions(screen.getByLabelText('Unit'), 'KG')
  await user.click(screen.getByRole('button', { name: 'Add to workout' }))
  expect(await screen.findByText('Row')).toBeInTheDocument()
  expect(fetchMock.mock.calls[1][0]).toBe('/api/exercises')
})

it('starts a session for a date with no saved workout', async () => {
  fetchMock.mockResolvedValueOnce(json({ detail: 'No sessions found' }, 404))
  fetchMock.mockResolvedValueOnce(json({ detail: 'Session not found' }, 404))
  fetchMock.mockResolvedValueOnce(json({ date: '2026-08-08', exercises: [] }, 201))
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: 'Start session' }))
  await waitFor(() => expect(screen.getByText('This session is ready. Add your first exercise below.')).toBeInTheDocument())
  expect(fetchMock.mock.calls[2][0]).toContain('/sessions?session_date=')
  expect(fetchMock.mock.calls[2][1].method).toBe('POST')
})

it('loads a session when a new date is selected', async () => {
  fetchMock.mockResolvedValueOnce(json({ date: '2026-08-04', exercises: [] }))
  fetchMock.mockResolvedValueOnce(json({ date: '2026-08-05', exercises: [] }))
  render(<App />)
  await screen.findByText('Add exercise')
  fireEvent.change(screen.getByLabelText('Workout date'), { target: { value: '2026-08-05' } })
  await waitFor(() => expect(fetchMock.mock.calls[1][0]).toBe('/api/sessions/2026-08-05'))
})
