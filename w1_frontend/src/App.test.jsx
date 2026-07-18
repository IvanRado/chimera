import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

const task = { uuid: 'a1', entry: 'Prepare project brief', status: 'pending' };

beforeEach(() => {
  global.fetch = vi.fn((url, options = {}) => {
    if (!options.method) return Promise.resolve({ ok: true, json: () => Promise.resolve({ entries: [task] }) });
    if (options.method === 'POST') return Promise.resolve({ ok: true, json: () => Promise.resolve({ ...task, entry: 'New task' }) });
    return Promise.resolve({ ok: true, status: 204, json: () => Promise.resolve({}) });
  });
});

afterEach(cleanup);

describe('App', () => {
  it('loads tasks and creates a new task from the add row', async () => {
    render(<App />);
    expect(await screen.findByText('Prepare project brief')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /add task/i }));
    fireEvent.change(screen.getByLabelText('Task name'), { target: { value: 'New task' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith('/list-entry', expect.objectContaining({ method: 'POST' })));
    expect(await screen.findByText('New task')).toBeInTheDocument();
  });

  it('reveals bulk actions when a task is selected', async () => {
    render(<App />);
    await screen.findByText('Prepare project brief');
    fireEvent.click(screen.getByLabelText('Select Prepare project brief'));
    expect(screen.getByText('1 selected')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /delete selected/i })).toBeInTheDocument();
  });
});
