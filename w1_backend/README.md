# To-do List API

```bash
docker compose up -d
DATABASE_URL=postgresql://todo:todo@localhost:54329/todo uv run uvicorn main:app --reload
```

The integration suite starts and removes the Dockerized PostgreSQL database:

```bash
uv sync --all-groups
uv run pytest
```

The API supports `POST`, `GET`, `PATCH`, and `DELETE` at `/list-entry`, including
bulk `PATCH` and `DELETE` at `/list-entry/bulk`.
