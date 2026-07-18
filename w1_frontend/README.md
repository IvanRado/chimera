# To-do List Frontend

A small React interface for the accompanying FastAPI to-do API. It keeps the workflow deliberately focused: a single vertical task list, an inline add/edit row, clear status chips, and a contextual toolbar for operations on selected tasks.

## Decisions

- **Inline editing and creation:** clicking **Add task** immediately adds an editable row, keeping task entry lightweight and avoiding modal interruptions. The same row is reused by the pencil action for consistency.
- **Bulk actions appear only when useful:** selecting one or more checkboxes reveals a compact toolbar for changing status or deleting the selection. This keeps the default list uncluttered while making batch work quick.
- **Accessible controls:** icon-only actions have labels, status uses text as well as color, and inputs are standard keyboard-operable controls.
- **No component or design library:** all UI is built with React and the project CSS. Responsive CSS condenses the rows on narrow screens.
- **API integration:** requests match the backend's `/list-entry` CRUD and `/list-entry/bulk` endpoints. Vite proxies those routes to `http://localhost:8000` during development, so the existing backend does not need CORS changes. To point at a hosted API, set `VITE_API_URL` to its origin.

## Run locally

Prerequisites: Node.js 20+ and the backend running on port 8000.

```bash
npm install
npm run dev
```

Open the address Vite prints (normally `http://localhost:5173`). Start the backend from its project according to its own setup instructions; this frontend expects it at `http://localhost:8000` by default.

## Tests and production build

```bash
npm test
npm run build
```

The tests mock the API and cover initial task loading, adding a task, and exposing bulk controls after selection.
