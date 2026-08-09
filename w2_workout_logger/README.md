# Workout Logger

Minimal workout logging app built with React/Vite and FastAPI/PostgreSQL. Sessions are keyed by date; exercises can be added, edited, and removed from any selected session.

## Run locally

Start the backend and database in one terminal:

```bash
cd backend
docker compose up --build
```

In another terminal, start the frontend:

```bash
cd frontend
npm install
npm run dev
```

Open the URL Vite prints (normally `http://localhost:5173`). Its development proxy forwards `/api` requests to the backend at port 8000.

## Test and build the frontend

```bash
cd frontend
npm test
npm run build
```

## Deploy the frontend container

Build from the `frontend` directory:

```bash
docker build -t workout-logger-web .
docker run --rm -p 8080:80 --network <backend-network> workout-logger-web
```

The included Nginx configuration proxies `/api` to a Docker service named `api` on port 8000, matching `backend/docker-compose.yml`.
