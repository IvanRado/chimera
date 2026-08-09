import type { Exercise, WorkoutSession } from './types'

const API_ROOT = import.meta.env.VITE_API_URL ?? '/api'

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_ROOT}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { detail?: string }
    throw new Error(body.detail ?? 'Something went wrong. Please try again.')
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>
}

export const api = {
  getLatest: () => request<WorkoutSession>('/sessions/latest'),
  getSession: (date: string) => request<WorkoutSession>(`/sessions/${date}`),
  startSession: (date: string) => request<WorkoutSession>(`/sessions?session_date=${date}`, { method: 'POST' }),
  deleteSession: (date: string) => request<void>(`/sessions/${date}`, { method: 'DELETE' }),
  addExercise: (exercise: Omit<Exercise, 'uuid'>) => request<Exercise>('/exercises', { method: 'POST', body: JSON.stringify(exercise) }),
  updateExercise: (id: string, fields: Partial<Pick<Exercise, 'name' | 'weight' | 'unit' | 'reps'>>) => request<Exercise>(`/exercises/${id}`, { method: 'PATCH', body: JSON.stringify(fields) }),
  deleteExercise: (id: string) => request<void>(`/exercises/${id}`, { method: 'DELETE' }),
}
