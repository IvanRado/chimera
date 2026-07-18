"""Integration tests against a real Dockerized PostgreSQL database."""

import os
import subprocess

import psycopg
import pytest
from fastapi.testclient import TestClient

TEST_DATABASE_URL = "postgresql://todo:todo@localhost:54329/todo"
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
from main import app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def postgres():
    subprocess.run(["docker", "compose", "up", "-d", "--wait"], check=True, timeout=90)
    yield
    subprocess.run(["docker", "compose", "down", "-v"], check=True, timeout=90)


@pytest.fixture(autouse=True)
def empty_table(postgres):
    with psycopg.connect(TEST_DATABASE_URL) as connection:
        with connection.cursor() as cursor:
            cursor.execute("TRUNCATE list_entries")
        connection.commit()


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


def create(client, entry, status="pending"):
    response = client.post("/list-entry", json={"entry": entry, "status": status})
    assert response.status_code == 201
    return response.json()


def test_create_and_list_with_status_filter(client):
    first = create(client, "Write integration tests")
    create(client, "Ship the API", "in_progress")
    response = client.get("/list-entry", params={"status": "pending"})
    assert response.status_code == 200
    assert response.json() == {"entries": [first]}


def test_get_and_update_one_entry(client):
    created = create(client, "Typo")
    response = client.patch(f"/list-entry/{created['uuid']}", json={"entry": "Corrected task", "status": "completed"})
    assert response.status_code == 200
    assert response.json() == {**created, "entry": "Corrected task", "status": "completed"}
    assert client.get(f"/list-entry/{created['uuid']}").json()["status"] == "completed"


def test_delete_one_entry_and_not_found_responses(client):
    created = create(client, "Remove me")
    assert client.delete(f"/list-entry/{created['uuid']}").status_code == 204
    assert client.get(f"/list-entry/{created['uuid']}").status_code == 404
    assert client.delete(f"/list-entry/{created['uuid']}").status_code == 404


def test_bulk_status_update_and_bulk_delete(client):
    first = create(client, "First")
    second = create(client, "Second")
    third = create(client, "Third")
    uuids = [first["uuid"], second["uuid"]]
    response = client.patch("/list-entry/bulk", json={"uuids": uuids, "status": "completed"})
    assert response.status_code == 200
    assert response.json() == {"affected": 2}
    assert {entry["status"] for entry in client.get("/list-entry").json()["entries"][:2]} == {"completed"}
    response = client.request("DELETE", "/list-entry/bulk", json={"uuids": uuids})
    assert response.status_code == 200
    assert response.json() == {"affected": 2}
    assert client.get("/list-entry").json() == {"entries": [third]}


def test_request_validation(client):
    assert client.post("/list-entry", json={"entry": ""}).status_code == 422
    assert client.patch("/list-entry/bulk", json={"uuids": [], "status": "completed"}).status_code == 422
