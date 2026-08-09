import os

import pytest
from fastapi.testclient import TestClient

import main


pytestmark = pytest.mark.skipif(
    not os.getenv("INTEGRATION_DATABASE_URL"), reason="Set INTEGRATION_DATABASE_URL to run against Postgres"
)


@pytest.fixture()
def client():
    original_engine = main.engine
    main.engine = main.create_engine(os.environ["INTEGRATION_DATABASE_URL"])
    try:
        yield TestClient(main.app)
    finally:
        main.engine.dispose()
        main.engine = original_engine


def test_seeded_data_and_database_mutations(client):
    latest = client.get("/sessions/latest")
    assert latest.status_code == 200
    assert latest.json()["date"] == "2026-08-03"

    created = client.post("/exercises", json={"name": "Row", "weight": 80, "unit": "KG", "date": "2026-08-05", "reps": 10})
    assert created.status_code == 201
    exercise_id = created.json()["uuid"]
    assert client.patch(f"/exercises/{exercise_id}", json={"reps": 12}).json()["reps"] == 12
    assert client.delete("/sessions/2026-08-05").status_code == 204
    assert client.get("/sessions/2026-08-05").status_code == 404
