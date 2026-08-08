from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

from main import Base, create_app, utcnow


@pytest.fixture()
def client(tmp_path):
    app = create_app(f"sqlite:///{tmp_path / 'pantry.db'}")
    with TestClient(app) as test_client:
        yield test_client


def item_payload(**overrides):
    payload = {"name": "Milk", "category": "Dairy", "quantity": 1, "unit": "LITRE"}
    payload.update(overrides)
    return payload


def test_add_item_defaults_expiry_and_marks_low_stock(client):
    response = client.post("/inventory-items", json=item_payload(quantity=0.25))
    assert response.status_code == 201
    body = response.json()
    assert body["low_stock"] is True
    assert body["expired"] is False
    assert body["expiration_date"] > body["purchase_date"]


def test_list_and_adjust_quantity(client):
    created = client.post("/inventory-items", json=item_payload(quantity=2)).json()
    updated = client.patch(f"/inventory-items/{created['uuid']}/quantity", json={"quantity": 0})
    assert updated.status_code == 200
    assert updated.json()["quantity"] == 0
    assert updated.json()["low_stock"] is True
    assert len(client.get("/inventory-items").json()) == 1


@pytest.mark.parametrize("payload", [item_payload(quantity=-1), item_payload(name="   ")])
def test_rejects_invalid_item_input(client, payload):
    assert client.post("/inventory-items", json=payload).status_code == 422


def test_only_empty_or_expired_items_can_be_removed(client):
    active = client.post("/inventory-items", json=item_payload()).json()
    assert client.delete(f"/inventory-items/{active['uuid']}").status_code == 409

    expired = client.post(
        "/inventory-items",
        json=item_payload(name="Old milk", expiration_date=(utcnow() - timedelta(days=1)).isoformat()),
    ).json()
    assert client.delete(f"/inventory-items/{expired['uuid']}").status_code == 204
    assert client.patch("/inventory-items/not-a-uuid/quantity", json={"quantity": 1}).status_code == 422
