BEGIN;

CREATE TABLE branches (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(20) NOT NULL UNIQUE,
    name VARCHAR(200) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT branches_code_not_blank CHECK (BTRIM(code) <> ''),
    CONSTRAINT branches_name_not_blank CHECK (BTRIM(name) <> '')
);

CREATE TABLE accounting_periods (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status VARCHAR(10) NOT NULL DEFAULT 'open',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT accounting_period_dates_valid
        CHECK (start_date <= end_date),
    CONSTRAINT accounting_period_status_valid
        CHECK (status IN ('open', 'locked')),
    CONSTRAINT accounting_periods_no_overlap
        EXCLUDE USING GIST (
            DATERANGE(start_date, end_date, '[]') WITH &&
        )
);

COMMIT;