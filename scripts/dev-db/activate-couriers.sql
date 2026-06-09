-- Purpose: enable debug courier profiles for local/dev scenario testing.
-- Expected database: courier-service database containing courier_profiles and courier_work_schedules.
-- Do not run this against the auth database unless you explicitly need to activate debug users there.
-- Prefer marker-based selection; do not assume a shared users table exists in the courier-service schema.

BEGIN;

DO $$
BEGIN
    -- Activate courier profiles created for debug scenarios
    -- This is the safest selector because debug scenarios should tag test couriers in notes.
    IF to_regclass('public.courier_profiles') IS NOT NULL THEN
        EXECUTE $sql$
            UPDATE courier_profiles
            SET employment_status = 'ACTIVE',
                is_verified = TRUE,
                can_take_orders = TRUE,
                updated_at = NOW()
            WHERE notes LIKE 'DEBUG_SCENARIO_%'
        $sql$;
    END IF;

    -- Activate schedules only for debug courier profiles.
    IF to_regclass('public.courier_work_schedules') IS NOT NULL
       AND to_regclass('public.courier_profiles') IS NOT NULL THEN
        EXECUTE $sql$
            UPDATE courier_work_schedules cws
            SET active = TRUE,
                updated_at = NOW()
            WHERE EXISTS (
                SELECT 1
                FROM courier_profiles cp
                WHERE cp.id = cws.courier_id
                  AND cp.notes LIKE 'DEBUG_SCENARIO_%'
            )
        $sql$;
    END IF;
END $$;

COMMIT;

-- If your environment requires test user activation in a separate auth database,
-- create a separate auth DB script that targets users with email LIKE '%@test.local'
-- or first_name/last_name LIKE 'DEBUG_SCENARIO_%'.
