from __future__ import annotations

import os
from datetime import date
from decimal import Decimal
from enum import Enum
from uuid import UUID, uuid4

from fastapi import Depends, FastAPI, HTTPException, Response, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import Date, Enum as SqlEnum, Numeric, String, Uuid, delete, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column
from sqlalchemy import create_engine


DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+psycopg://workout:workout@db:5432/workout")
engine = create_engine(DATABASE_URL)


class Base(DeclarativeBase):
    pass


class Unit(str, Enum):
    LBS = "LBS"
    KG = "KG"


class WorkoutLog(Base):
    __tablename__ = "workout_ogs"

    uuid: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    weight: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    unit: Mapped[Unit] = mapped_column(SqlEnum(Unit, name="weight_unit"), nullable=False)
    date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    reps: Mapped[int] = mapped_column(nullable=False)


class ExerciseCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    weight: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    unit: Unit
    date: date
    reps: int = Field(ge=0)


class ExerciseUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    weight: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    unit: Unit | None = None
    reps: int | None = Field(default=None, ge=0)


class ExerciseOut(ExerciseCreate):
    model_config = ConfigDict(from_attributes=True)
    uuid: UUID


class SessionOut(BaseModel):
    date: date
    exercises: list[ExerciseOut]


def get_db():
    with Session(engine) as session:
        yield session


class WorkoutService:
    def __init__(self, db: Session):
        self.db = db

    def start_session(self, session_date: date) -> SessionOut:
        if self._session_exercises(session_date):
            raise HTTPException(status_code=409, detail="A session already exists for this date")
        return SessionOut(date=session_date, exercises=[])

    def get_latest_session(self) -> SessionOut:
        session_date = self.db.scalar(select(WorkoutLog.date).order_by(WorkoutLog.date.desc()).limit(1))
        if not session_date:
            raise HTTPException(status_code=404, detail="No sessions found")
        return SessionOut(date=session_date, exercises=self._session_exercises(session_date))

    def get_session(self, session_date: date) -> SessionOut:
        exercises = self._session_exercises(session_date)
        if not exercises:
            raise HTTPException(status_code=404, detail="Session not found")
        return SessionOut(date=session_date, exercises=exercises)

    def delete_session(self, session_date: date) -> None:
        result = self.db.execute(delete(WorkoutLog).where(WorkoutLog.date == session_date))
        if not result.rowcount:
            raise HTTPException(status_code=404, detail="Session not found")
        self.db.commit()

    def add_exercise(self, payload: ExerciseCreate) -> WorkoutLog:
        exercise = WorkoutLog(**payload.model_dump())
        self.db.add(exercise)
        self.db.commit()
        self.db.refresh(exercise)
        return exercise

    def update_exercise(self, exercise_id: UUID, payload: ExerciseUpdate) -> WorkoutLog:
        exercise = self._exercise(exercise_id)
        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(exercise, field, value)
        self.db.commit()
        self.db.refresh(exercise)
        return exercise

    def delete_exercise(self, exercise_id: UUID) -> None:
        self.db.delete(self._exercise(exercise_id))
        self.db.commit()

    def _session_exercises(self, session_date: date) -> list[WorkoutLog]:
        return self.db.scalars(
            select(WorkoutLog).where(WorkoutLog.date == session_date).order_by(WorkoutLog.name, WorkoutLog.uuid)
        ).all()

    def _exercise(self, exercise_id: UUID) -> WorkoutLog:
        exercise = self.db.get(WorkoutLog, exercise_id)
        if not exercise:
            raise HTTPException(status_code=404, detail="Exercise not found")
        return exercise


def get_service(db: Session = Depends(get_db)) -> WorkoutService:
    return WorkoutService(db)


app = FastAPI(title="Workout Logger")


@app.post("/sessions", response_model=SessionOut, status_code=status.HTTP_201_CREATED)
def start_session(session_date: date, service: WorkoutService = Depends(get_service)):
    return service.start_session(session_date)


@app.get("/sessions/latest", response_model=SessionOut)
def get_latest_session(service: WorkoutService = Depends(get_service)):
    return service.get_latest_session()


@app.get("/sessions/{session_date}", response_model=SessionOut)
def get_session(session_date: date, service: WorkoutService = Depends(get_service)):
    return service.get_session(session_date)


@app.delete("/sessions/{session_date}", status_code=status.HTTP_204_NO_CONTENT)
def delete_session(session_date: date, service: WorkoutService = Depends(get_service)):
    service.delete_session(session_date)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post("/exercises", response_model=ExerciseOut, status_code=status.HTTP_201_CREATED)
def add_exercise(payload: ExerciseCreate, service: WorkoutService = Depends(get_service)):
    return service.add_exercise(payload)


@app.patch("/exercises/{exercise_id}", response_model=ExerciseOut)
def update_exercise(exercise_id: UUID, payload: ExerciseUpdate, service: WorkoutService = Depends(get_service)):
    return service.update_exercise(exercise_id, payload)


@app.delete("/exercises/{exercise_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_exercise(exercise_id: UUID, service: WorkoutService = Depends(get_service)):
    service.delete_exercise(exercise_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
