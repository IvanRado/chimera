import { FormEvent, useEffect, useState } from 'react'
import { api } from './api'
import type { Exercise, Unit, WorkoutSession } from './types'

const today = () => new Date().toLocaleDateString('en-CA')
const prettyDate = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })

type Draft = { name: string; weight: string; reps: string; unit: Unit }
const emptyDraft: Draft = { name: '', weight: '', reps: '', unit: 'LBS' }

export default function App() {
  const [selectedDate, setSelectedDate] = useState(today)
  const [session, setSession] = useState<WorkoutSession | null>(null)
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [editing, setEditing] = useState<Exercise | null>(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)

  const loadDate = async (date: string) => {
    setLoading(true)
    setMessage('')
    try {
      setSession(await api.getSession(date))
    } catch (error) {
      if (error instanceof Error && error.message !== 'Session not found') setMessage(error.message)
      setSession(null)
    } finally { setLoading(false) }
  }

  useEffect(() => {
    api.getLatest().then((latest) => {
      setSelectedDate(latest.date)
      setSession(latest)
    }).catch(() => loadDate(selectedDate)).finally(() => setLoading(false))
    // Load the latest workout once, then dates are explicitly selected by the user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const selectDate = (date: string) => {
    setSelectedDate(date)
    void loadDate(date)
  }

  const startSession = async () => {
    setMessage('')
    try {
      const created = await api.startSession(selectedDate)
      setSession(created)
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to start session.') }
  }

  const addExercise = async (event: FormEvent) => {
    event.preventDefault()
    if (!draft.name.trim() || draft.weight === '' || draft.reps === '') return
    setMessage('')
    try {
      const exercise = await api.addExercise({ name: draft.name.trim(), weight: Number(draft.weight), reps: Number(draft.reps), unit: draft.unit, date: selectedDate })
      setSession((current) => ({ date: selectedDate, exercises: [...(current?.exercises ?? []), exercise] }))
      setDraft(emptyDraft)
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to add exercise.') }
  }

  const saveExercise = async (event: FormEvent) => {
    event.preventDefault()
    if (!editing) return
    try {
      const updated = await api.updateExercise(editing.uuid, { name: editing.name, weight: Number(editing.weight), reps: Number(editing.reps), unit: editing.unit })
      setSession((current) => current && { ...current, exercises: current.exercises.map((item) => item.uuid === updated.uuid ? updated : item) })
      setEditing(null)
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to save changes.') }
  }

  const removeExercise = async (exercise: Exercise) => {
    if (!window.confirm(`Remove ${exercise.name}?`)) return
    try {
      await api.deleteExercise(exercise.uuid)
      setSession((current) => current && { ...current, exercises: current.exercises.filter((item) => item.uuid !== exercise.uuid) })
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to remove exercise.') }
  }

  const removeSession = async () => {
    if (!session || !window.confirm('Delete this entire workout?')) return
    try {
      await api.deleteSession(session.date)
      setSession(null)
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to delete session.') }
  }

  return <main className="app-shell">
    <header>
      <div><p className="eyebrow">TRAINING JOURNAL</p><h1>Lift Log</h1></div>
      <button className="today" onClick={() => selectDate(today())}>Today</button>
    </header>

    <section className="date-bar">
      <label htmlFor="session-date">Workout date</label>
      <input id="session-date" type="date" value={selectedDate} onChange={(event) => selectDate(event.target.value)} />
      <strong>{prettyDate(selectedDate)}</strong>
    </section>

    {message && <p className="notice" role="alert">{message}</p>}
    {loading ? <p className="empty">Loading workout…</p> : !session ? <section className="empty-panel">
      <p className="eyebrow">NO WORKOUT LOGGED</p><h2>Ready when you are.</h2><p>Start a session for {prettyDate(selectedDate)} and add your first set.</p>
      <button className="primary" onClick={startSession}>Start session</button>
    </section> : <>
      <section className="session-heading"><div><p className="eyebrow">{session.exercises.length} {session.exercises.length === 1 ? 'EXERCISE' : 'EXERCISES'}</p><h2>{prettyDate(session.date)}</h2></div><button className="danger" onClick={removeSession}>Delete session</button></section>
      <section className="exercise-list" aria-label="Exercises">
        {session.exercises.length === 0 && <p className="empty">This session is ready. Add your first exercise below.</p>}
        {session.exercises.map((exercise) => <article className="exercise" key={exercise.uuid}>
          <div><h3>{exercise.name}</h3><p>{exercise.weight} {exercise.unit} <span>×</span> {exercise.reps} reps</p></div>
          <div className="row-actions"><button onClick={() => setEditing(exercise)}>Edit</button><button aria-label={`Delete ${exercise.name}`} onClick={() => void removeExercise(exercise)}>×</button></div>
        </article>)}
      </section>
      <form className="add-form" onSubmit={addExercise}><h2>Add exercise</h2>
        <label>Exercise<input aria-label="Exercise name" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="e.g. Back squat" required /></label>
        <div className="form-grid"><label>Weight<input aria-label="Weight" type="number" min="0" step="0.5" value={draft.weight} onChange={(event) => setDraft({ ...draft, weight: event.target.value })} required /></label><label>Unit<select aria-label="Unit" value={draft.unit} onChange={(event) => setDraft({ ...draft, unit: event.target.value as Unit })}><option>LBS</option><option>KG</option></select></label><label>Reps<input aria-label="Reps" type="number" min="0" value={draft.reps} onChange={(event) => setDraft({ ...draft, reps: event.target.value })} required /></label></div>
        <button className="primary" type="submit">Add to workout</button>
      </form>
    </>}
    {editing && <div className="dialog-backdrop" role="presentation"><form className="dialog" onSubmit={saveExercise} aria-label="Edit exercise"><div><p className="eyebrow">EDIT EXERCISE</p><h2>Update your set</h2></div><label>Exercise<input value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} required /></label><div className="form-grid"><label>Weight<input type="number" min="0" step="0.5" value={editing.weight} onChange={(event) => setEditing({ ...editing, weight: event.target.value })} required /></label><label>Unit<select value={editing.unit} onChange={(event) => setEditing({ ...editing, unit: event.target.value as Unit })}><option>LBS</option><option>KG</option></select></label><label>Reps<input type="number" min="0" value={editing.reps} onChange={(event) => setEditing({ ...editing, reps: Number(event.target.value) })} required /></label></div><div className="dialog-actions"><button type="button" onClick={() => setEditing(null)}>Cancel</button><button className="primary" type="submit">Save changes</button></div></form></div>}
  </main>
}
