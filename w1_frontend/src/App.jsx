import { useEffect, useMemo, useState } from 'react';
import { api } from './api';

const STATUSES = [
  ['pending', 'To do'],
  ['in_progress', 'In progress'],
  ['completed', 'Completed'],
];

function Icon({ children }) {
  return <span aria-hidden="true">{children}</span>;
}

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState({ entry: '', status: 'pending' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const selectedIds = useMemo(() => [...selected], [selected]);
  const allSelected = tasks.length > 0 && selected.size === tasks.length;

  useEffect(() => { loadTasks(); }, []);

  async function loadTasks() {
    setLoading(true);
    try {
      const data = await api.list();
      setTasks(data.entries);
      setError('');
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  function beginAdd() {
    setEditing('new');
    setDraft({ entry: '', status: 'pending' });
  }

  function beginEdit(task) {
    setEditing(task.uuid);
    setDraft({ entry: task.entry, status: task.status });
  }

  function toggleTask(id) {
    setSelected((current) => {
      const next = new Set(current);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  async function saveTask(event) {
    event.preventDefault();
    const entry = draft.entry.trim();
    if (!entry) return;
    setSaving(true);
    try {
      if (editing === 'new') {
        const task = await api.create({ ...draft, entry });
        setTasks((current) => [...current, task]);
      } else {
        const task = await api.update(editing, { ...draft, entry });
        setTasks((current) => current.map((item) => item.uuid === task.uuid ? task : item));
      }
      setEditing(null);
      setError('');
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  async function deleteTask(id) {
    try {
      await api.remove(id);
      setTasks((current) => current.filter((task) => task.uuid !== id));
      setSelected((current) => { const next = new Set(current); next.delete(id); return next; });
    } catch (err) { setError(err.message); }
  }

  async function bulkStatus(status) {
    try {
      await api.bulkUpdate(selectedIds, status);
      setTasks((current) => current.map((task) => selected.has(task.uuid) ? { ...task, status } : task));
      setSelected(new Set());
    } catch (err) { setError(err.message); }
  }

  async function bulkDelete() {
    try {
      await api.bulkRemove(selectedIds);
      setTasks((current) => current.filter((task) => !selected.has(task.uuid)));
      setSelected(new Set());
    } catch (err) { setError(err.message); }
  }

  return <main className="app-shell">
    <section className="task-card" aria-labelledby="page-title">
      <header className="page-header">
        <div><p className="eyebrow">Personal workspace</p><h1 id="page-title">Tasks</h1></div>
        <button className="primary-button" onClick={beginAdd} disabled={editing !== null}><Icon>＋</Icon> Add task</button>
      </header>

      {error && <div className="error" role="alert">{error}<button onClick={() => setError('')} aria-label="Dismiss error">×</button></div>}

      {selected.size > 0 && <div className="bulk-bar" aria-label="Bulk actions">
        <strong>{selected.size} selected</strong>
        <label>Change status <select aria-label="Change selected status" defaultValue="" onChange={(e) => { if (e.target.value) { bulkStatus(e.target.value); e.target.value = ''; } }}><option value="" disabled>Choose status</option>{STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <button className="text-button danger" onClick={bulkDelete}><Icon>⌫</Icon> Delete selected</button>
      </div>}

      <div className="list-header"><input aria-label="Select all tasks" type="checkbox" checked={allSelected} onChange={() => setSelected(allSelected ? new Set() : new Set(tasks.map((task) => task.uuid)))} /><span>Task</span><span>Status</span><span className="actions-heading">Actions</span></div>
      <div className="task-list">
        {editing === 'new' && <TaskForm draft={draft} setDraft={setDraft} onSubmit={saveTask} onCancel={() => setEditing(null)} saving={saving} />}
        {loading ? <p className="empty-state">Loading tasks…</p> : tasks.length === 0 && editing !== 'new' ? <p className="empty-state">No tasks yet. Add one to get started.</p> : tasks.map((task) => editing === task.uuid ? <TaskForm key={task.uuid} draft={draft} setDraft={setDraft} onSubmit={saveTask} onCancel={() => setEditing(null)} saving={saving} /> : <TaskRow key={task.uuid} task={task} checked={selected.has(task.uuid)} onToggle={() => toggleTask(task.uuid)} onEdit={() => beginEdit(task)} onDelete={() => deleteTask(task.uuid)} />)}
      </div>
    </section>
  </main>;
}

function TaskRow({ task, checked, onToggle, onEdit, onDelete }) {
  return <article className="task-row">
    <input aria-label={`Select ${task.entry}`} type="checkbox" checked={checked} onChange={onToggle} />
    <p>{task.entry}</p>
    <span className={`status ${task.status}`}>{STATUSES.find(([value]) => value === task.status)?.[1]}</span>
    <div className="row-actions"><button className="icon-button" onClick={onEdit} aria-label={`Edit ${task.entry}`}><Icon>✎</Icon></button><button className="icon-button danger" onClick={onDelete} aria-label={`Delete ${task.entry}`}><Icon>⌫</Icon></button></div>
  </article>;
}

function TaskForm({ draft, setDraft, onSubmit, onCancel, saving }) {
  return <form className="task-row task-form" onSubmit={onSubmit}>
    <span />
    <input autoFocus aria-label="Task name" maxLength="64" value={draft.entry} onChange={(e) => setDraft({ ...draft, entry: e.target.value })} placeholder="What needs to be done?" />
    <select aria-label="Task status" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>{STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
    <div className="row-actions"><button className="save-button" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button><button type="button" className="text-button" onClick={onCancel}>Cancel</button></div>
  </form>;
}
