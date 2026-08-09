# Pantry Pal

Pantry Pal is a single-user grocery inventory manager. The React frontend supports adding items, searching and filtering by category or status, adjusting quantities, and removing items once empty or expired.

## Run the full stack locally

Prerequisites: Docker Compose, Node.js 22+ and npm.

Start PostgreSQL and the API:

```bash
cd backend
docker compose up --build
```

This starts PostgreSQL on `localhost:5432` and the API on `http://localhost:8000`. Confirm the API is ready at `http://localhost:8000/health`.

In a second terminal, start the Vite frontend:

```bash
cd frontend
npm install
npm run dev
```

Open the URL printed by Vite, usually `http://localhost:5173`.

The frontend calls `http://localhost:8000` by default. The API permits requests from the Vite dev server and a locally served frontend on port 8080. If you use another frontend origin, set `CORS_ORIGINS` for the API to a comma-separated list, for example:

```bash
CORS_ORIGINS=http://localhost:3000,http://localhost:5173
```

To stop the backend stack, press `Ctrl+C`, then run `docker compose down` from `backend`. Add `-v` only when you intentionally want to delete the local database volume.

## Validate and deploy

```bash
cd frontend
npm test
npm run build
docker build -t pantry-pal-frontend .
docker run -p 8080:80 pantry-pal-frontend
```

Open `http://localhost:8080` for the containerized frontend. Keep the API Compose stack running; the browser will still reach it at `http://localhost:8000`.
