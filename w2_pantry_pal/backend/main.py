from __future__ import annotations

import os
import uuid
from datetime import datetime, timedelta, timezone
from enum import Enum
from typing import Generator

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import DateTime, Enum as SqlEnum, Float, String, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker
from sqlalchemy.types import Uuid


class Category(str, Enum):
    FRUITS = "Fruits"
    VEGETABLES = "Vegetables"
    MEAT = "Meat"
    FISH = "Fish"
    DAIRY = "Dairy"
    GRAINS = "Grains"
    DRY_GOODS = "Dry Goods"


class Unit(str, Enum):
    EACH = "EACH"
    GRAM = "GRAM"
    KILOGRAM = "KILOGRAM"
    POUNDS = "POUNDS"
    LITRE = "LITRE"
    OUNCE = "OUNCE"


LOW_STOCK_THRESHOLDS = {
    Unit.EACH: 1,
    Unit.GRAM: 100,
    Unit.KILOGRAM: 0.5,
    Unit.POUNDS: 0.5,
    Unit.LITRE: 0.25,
    Unit.OUNCE: 8,
}


class Base(DeclarativeBase):
    pass


class InventoryItem(Base):
    __tablename__ = "inventory_items"

    uuid: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[Category] = mapped_column(SqlEnum(Category, native_enum=False), nullable=False)
    quantity: Mapped[float] = mapped_column(Float, nullable=False)
    unit: Mapped[Unit] = mapped_column(SqlEnum(Unit, native_enum=False), nullable=False)
    purchase_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    expiration_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class ItemCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    category: Category
    quantity: float = Field(ge=0)
    unit: Unit
    expiration_date: datetime | None = None

    @field_validator("name")
    @classmethod
    def name_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("name must not be blank")
        return value.strip()


class QuantityUpdate(BaseModel):
    quantity: float = Field(ge=0)


class ItemRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    uuid: uuid.UUID
    name: str
    category: Category
    quantity: float
    unit: Unit
    purchase_date: datetime
    expiration_date: datetime
    low_stock: bool
    near_expiry: bool
    expired: bool


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def as_utc(value: datetime) -> datetime:
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value


def as_read(item: InventoryItem, now: datetime | None = None) -> ItemRead:
    now = now or utcnow()
    purchase_date = as_utc(item.purchase_date)
    expiration_date = as_utc(item.expiration_date)
    expired = expiration_date <= now
    return ItemRead(
        uuid=item.uuid,
        name=item.name,
        category=item.category,
        quantity=item.quantity,
        unit=item.unit,
        purchase_date=purchase_date,
        expiration_date=expiration_date,
        low_stock=item.quantity <= LOW_STOCK_THRESHOLDS[item.unit],
        near_expiry=not expired and expiration_date <= now + timedelta(days=2),
        expired=expired,
    )


class InventoryService:
    def __init__(self, session: Session) -> None:
        self.session = session

    def list_items(self) -> list[ItemRead]:
        items = self.session.scalars(
            select(InventoryItem).order_by(InventoryItem.purchase_date.desc())
        )
        return [as_read(item) for item in items]

    def add_item(self, payload: ItemCreate) -> ItemRead:
        purchase_date = utcnow()
        item = InventoryItem(
            name=payload.name,
            category=payload.category,
            quantity=payload.quantity,
            unit=payload.unit,
            purchase_date=purchase_date,
            expiration_date=payload.expiration_date or purchase_date + timedelta(days=7),
        )
        self.session.add(item)
        self.session.commit()
        self.session.refresh(item)
        return as_read(item)

    def adjust_quantity(self, item_id: uuid.UUID, quantity: float) -> ItemRead:
        item = self._get_item(item_id)
        item.quantity = quantity
        self.session.commit()
        self.session.refresh(item)
        return as_read(item)

    def remove_item(self, item_id: uuid.UUID) -> None:
        item = self._get_item(item_id)
        if item.quantity != 0 and as_utc(item.expiration_date) > utcnow():
            raise HTTPException(
                status_code=409, detail="Only empty or expired items can be removed"
            )
        self.session.delete(item)
        self.session.commit()

    def _get_item(self, item_id: uuid.UUID) -> InventoryItem:
        item = self.session.get(InventoryItem, item_id)
        if item is None:
            raise HTTPException(status_code=404, detail="Inventory item not found")
        return item


def create_app(database_url: str | None = None) -> FastAPI:
    url = database_url or os.getenv("DATABASE_URL", "postgresql+psycopg://postgres:postgres@localhost:5432/pantry")
    connect_args = {"check_same_thread": False} if url.startswith("sqlite") else {}
    engine = create_engine(url, connect_args=connect_args)
    session_factory = sessionmaker(engine, expire_on_commit=False)

    app = FastAPI(title="Pantry Pal API")
    allowed_origins = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080,http://127.0.0.1:8080",
    ).split(",")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type"],
    )
    app.state.engine = engine
    app.state.session_factory = session_factory

    @app.on_event("startup")
    def create_tables() -> None:
        Base.metadata.create_all(engine)

    @app.on_event("shutdown")
    def close_engine() -> None:
        engine.dispose()

    def get_session() -> Generator[Session, None, None]:
        with session_factory() as session:
            yield session

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/inventory-items", response_model=list[ItemRead])
    def list_items(session: Session = Depends(get_session)) -> list[ItemRead]:
        return InventoryService(session).list_items()

    @app.post("/inventory-items", response_model=ItemRead, status_code=status.HTTP_201_CREATED)
    def add_item(payload: ItemCreate, session: Session = Depends(get_session)) -> ItemRead:
        return InventoryService(session).add_item(payload)

    @app.patch("/inventory-items/{item_id}/quantity", response_model=ItemRead)
    def adjust_quantity(item_id: uuid.UUID, payload: QuantityUpdate, session: Session = Depends(get_session)) -> ItemRead:
        return InventoryService(session).adjust_quantity(item_id, payload.quantity)

    @app.delete("/inventory-items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
    def remove_item(item_id: uuid.UUID, session: Session = Depends(get_session)) -> None:
        InventoryService(session).remove_item(item_id)

    return app


app = create_app()
