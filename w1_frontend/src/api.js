const BASE_URL = import.meta.env.VITE_API_URL ?? '';

async function request(path, options = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  if (!response.ok) throw new Error('Something went wrong. Please try again.');
  return response.status === 204 ? null : response.json();
}

export const api = {
  list: () => request('/list-entry'),
  create: (task) => request('/list-entry', { method: 'POST', body: JSON.stringify(task) }),
  update: (id, task) => request(`/list-entry/${id}`, { method: 'PATCH', body: JSON.stringify(task) }),
  remove: (id) => request(`/list-entry/${id}`, { method: 'DELETE' }),
  bulkUpdate: (uuids, status) => request('/list-entry/bulk', { method: 'PATCH', body: JSON.stringify({ uuids, status }) }),
  bulkRemove: (uuids) => request('/list-entry/bulk', { method: 'DELETE', body: JSON.stringify({ uuids }) }),
};
