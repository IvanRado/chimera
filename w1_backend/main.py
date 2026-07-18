"""FastAPI backend for a single user's to-do list."""

from __future__ import annotations

import os
from contextlib import contextmanager
from enum import StrEnum
from typing import Annotated, Iterator
from uuid import UUID

import psycopg
from fastapi import Depends, FastAPI, HTTPException, Query, Response, status
from pydantic import BaseModel, ConfigDict, Field, model_validator
from psycopg.rows import dict_row


class EntryStatus(StrEnum):
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"


class ListEntryCreate(BaseModel):
    entry: str = Field(min_length=1, max_length=64)
    status: EntryStatus = EntryStatus.PENDING


class ListEntryUpdate(BaseModel):
    entry: str | None = Field(default=None, min_length=1, max_length=64)
    status: EntryStatus | None = None

    @model_validator(mode="after")
    def requires_change(self) -> "ListEntryUpdate":
        if self.entry is None and self.status is None:
            raise ValueError("at least one field must be supplied")
        return self


class ListEntry(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    uuid: UUID
    entry: str
    status: EntryStatus


class ListEntriesResponse(BaseModel):
    entries: list[ListEntry]


class BulkStatusUpdate(BaseModel):
    uuids: list[UUID] = Field(min_length=1)
    status: EntryStatus


class BulkDelete(BaseModel):
    uuids: list[UUID] = Field(min_length=1)


class BulkOperationResponse(BaseModel):
    affected: int


DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://todo:todo@localhost:5432/todo")


@contextmanager
def database_connection() -> Iterator[psycopg.Connection]:
    with psycopg.connect(DATABASE_URL, row_factory=dict_row) as connection:
        yield connection


class ListEntryService:
    """Database-backed business operations for list entries."""

    def __init__(self, connection: psycopg.Connection):
        self.connection = connection

    def create(self, payload: ListEntryCreate) -> dict:
        with self.connection.cursor() as cursor:
            cursor.execute(
                "INSERT INTO list_entries (entry, status) VALUES (%s, %s) RETURNING uuid, entry, status",
                (payload.entry, payload.status.value),
            )
            return cursor.fetchone()

    def list(self, entry_status: EntryStatus | None = None) -> list[dict]:
        with self.connection.cursor() as cursor:
            if entry_status is None:
                cursor.execute("SELECT uuid, entry, status FROM list_entries ORDER BY created_at, uuid")
            else:
                cursor.execute(
                    "SELECT uuid, entry, status FROM list_entries WHERE status = %s ORDER BY created_at, uuid",
                    (entry_status.value,),
                )
            return cursor.fetchall()

    def get(self, entry_uuid: UUID) -> dict | None:
        with self.connection.cursor() as cursor:
            cursor.execute("SELECT uuid, entry, status FROM list_entries WHERE uuid = %s", (entry_uuid,))
            return cursor.fetchone()

    def update(self, entry_uuid: UUID, payload: ListEntryUpdate) -> dict | None:
        fields, values = [], []
        if payload.entry is not None:
            fields.append("entry = %s")
            values.append(payload.entry)
        if payload.status is not None:
            fields.append("status = %s")
            values.append(payload.status.value)
        values.append(entry_uuid)
        with self.connection.cursor() as cursor:
            cursor.execute(f"UPDATE list_entries SET {', '.join(fields)} WHERE uuid = %s RETURNING uuid, entry, status", values)
            return cursor.fetchone()

    def delete(self, entry_uuid: UUID) -> bool:
        with self.connection.cursor() as cursor:
            cursor.execute("DELETE FROM list_entries WHERE uuid = %s", (entry_uuid,))
            return cursor.rowcount == 1

    def update_many(self, payload: BulkStatusUpdate) -> int:
        with self.connection.cursor() as cursor:
            cursor.execute("UPDATE list_entries SET status = %s WHERE uuid = ANY(%s)", (payload.status.value, payload.uuids))
            return cursor.rowcount

    def delete_many(self, payload: BulkDelete) -> int:
        with self.connection.cursor() as cursor:
            cursor.execute("DELETE FROM list_entries WHERE uuid = ANY(%s)", (payload.uuids,))
            return cursor.rowcount


def get_service() -> Iterator[ListEntryService]:
    with database_connection() as connection:
        with connection.transaction():
            yield ListEntryService(connection)


Service = Annotated[ListEntryService, Depends(get_service)]
app = FastAPI(title="To-do List API")


def entry_or_404(entry: dict | None) -> dict:
    if entry is None:
        raise HTTPException(status_code=404, detail="list entry not found")
    return entry


@app.post("/list-entry", response_model=ListEntry, status_code=status.HTTP_201_CREATED)
def create_list_entry(payload: ListEntryCreate, service: Service) -> dict:
    return service.create(payload)


@app.get("/list-entry", response_model=ListEntriesResponse)
def list_entries(service: Service, status: EntryStatus | None = Query(default=None)) -> dict:
    return {"entries": service.list(status)}


@app.patch("/list-entry/bulk", response_model=BulkOperationResponse)
def update_entries(payload: BulkStatusUpdate, service: Service) -> dict:
    return {"affected": service.update_many(payload)}


@app.delete("/list-entry/bulk", response_model=BulkOperationResponse)
def delete_entries(payload: BulkDelete, service: Service) -> dict:
    return {"affected": service.delete_many(payload)}


@app.get("/list-entry/{entry_uuid}", response_model=ListEntry)
def get_list_entry(entry_uuid: UUID, service: Service) -> dict:
    return entry_or_404(service.get(entry_uuid))


@app.patch("/list-entry/{entry_uuid}", response_model=ListEntry)
def update_list_entry(entry_uuid: UUID, payload: ListEntryUpdate, service: Service) -> dict:
    return entry_or_404(service.update(entry_uuid, payload))


@app.delete("/list-entry/{entry_uuid}", status_code=status.HTTP_204_NO_CONTENT)
def delete_list_entry(entry_uuid: UUID, service: Service) -> Response:
    if not service.delete(entry_uuid):
        raise HTTPException(status_code=404, detail="list entry not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
