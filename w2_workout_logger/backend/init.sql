CREATE TYPE weight_unit AS ENUM ('LBS', 'KG');

CREATE TABLE workout_ogs (
    uuid UUID PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    weight NUMERIC(10, 2) NOT NULL CHECK (weight >= 0),
    unit weight_unit NOT NULL,
    date DATE NOT NULL,
    reps INTEGER NOT NULL CHECK (reps >= 0)
);

CREATE INDEX workout_ogs_date_idx ON workout_ogs (date);

INSERT INTO workout_ogs (uuid, name, weight, unit, date, reps) VALUES
('00000000-0000-0000-0000-000000000001', 'Bench Press', 135, 'LBS', '2026-08-01', 8),
('00000000-0000-0000-0000-000000000002', 'Squat', 100, 'KG', '2026-08-03', 5);
