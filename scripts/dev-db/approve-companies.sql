-- Purpose: approve/activate local/dev scenario companies only when approval blocks order flow.
-- Current company schema has no approval/status column, so this script only updates
-- columns if they exist in a local schema variant.
-- Forbidden: assignment, route, pickup, dropoff, delivery, or OTP mutation.

BEGIN;

DO $$
DECLARE
    set_clause TEXT := '';
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'companies' AND column_name = 'approved'
    ) THEN
        set_clause := set_clause || 'approved = TRUE, ';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'companies' AND column_name = 'is_active'
    ) THEN
        set_clause := set_clause || 'is_active = TRUE, ';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'companies' AND column_name = 'status'
    ) THEN
        set_clause := set_clause || 'status = ''APPROVED'', ';
    END IF;

    IF set_clause <> '' THEN
        EXECUTE 'UPDATE companies SET '
            || set_clause
            || 'updated_at = NOW()
                WHERE name LIKE ''DEBUG_SCENARIO_%''
                   OR EXISTS (
                       SELECT 1
                       FROM employees e
                       WHERE e.company_id = companies.id
                         AND e.email LIKE ''%@test.local''
                   )';
    END IF;
END $$;

COMMIT;
