from datetime import date

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool

import main


def client_with_empty_db():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    main.Base.metadata.create_all(engine)

    def get_db():
        with main.Session(engine) as session:
            yield session

    main.app.dependency_overrides[main.get_db] = get_db
    return TestClient(main.app)


def test_exercise_lifecycle_and_session_lookup():
    with client_with_empty_db() as client:
        started = client.post("/sessions?session_date=2026-08-04")
        assert started.status_code == 201
        assert started.json()["exercises"] == []
        created = client.post("/exercises", json={"name": "Deadlift", "weight": 100, "unit": "KG", "date": "2026-08-04", "reps": 5})
        assert created.status_code == 201
        exercise_id = created.json()["uuid"]
        updated = client.patch(f"/exercises/{exercise_id}", json={"weight": 105, "reps": 4})
        assert updated.status_code == 200
        assert updated.json()["weight"] == "105.00"
        session = client.get("/sessions/2026-08-04")
        assert session.status_code == 200
        assert session.json()["exercises"][0]["reps"] == 4
        assert client.delete(f"/exercises/{exercise_id}").status_code == 204
        assert client.get("/sessions/2026-08-04").status_code == 404
    main.app.dependency_overrides.clear()


def test_validation_and_missing_resources():
    with client_with_empty_db() as client:
        started = client.post("/sessions?session_date=2026-08-04")
        assert started.status_code == 201
        assert started.json()["exercises"] == []
        assert client.post("/exercises", json={"name": "", "weight": -1, "unit": "STONE", "date": "2026-08-04", "reps": -1}).status_code == 422
        assert client.get("/sessions/latest").status_code == 404
        assert client.delete("/sessions/2026-08-04").status_code == 404
        assert client.patch("/exercises/00000000-0000-0000-0000-000000000001", json={"reps": 1}).status_code == 404
    main.app.dependency_overrides.clear()
