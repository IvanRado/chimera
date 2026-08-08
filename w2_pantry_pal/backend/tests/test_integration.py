import os
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete

from main import Base, InventoryItem, create_app, utcnow


@pytest.fixture(scope="module")
def client():
    database_url = os.getenv("TEST_DATABASE_URL")
    if not database_url:
        pytest.skip("set TEST_DATABASE_URL to run Postgres integration tests")
    app = create_app(database_url)
    with TestClient(app) as test_client:
        with app.state.session_factory() as session:
            session.execute(delete(InventoryItem))
            session.commit()
        yield test_client
    Base.metadata.drop_all(app.state.engine)


def test_postgres_inventory_workflow(client):
    payload = {
        "name": "Bananas",
        "category": "Fruits",
        "quantity": 6,
        "unit": "EACH",
        "expiration_date": (utcnow() + timedelta(days=1)).isoformat(),
    }
    created = client.post("/inventory-items", json=payload)
    assert created.status_code == 201
    item = created.json()
    assert item["near_expiry"] is True

    listed = client.get("/inventory-items")
    assert listed.status_code == 200
    assert [entry["uuid"] for entry in listed.json()] == [item["uuid"]]

    assert client.patch(f"/inventory-items/{item['uuid']}/quantity", json={"quantity": 0}).status_code == 200
    assert client.delete(f"/inventory-items/{item['uuid']}").status_code == 204
    assert client.get("/inventory-items").json() == []
