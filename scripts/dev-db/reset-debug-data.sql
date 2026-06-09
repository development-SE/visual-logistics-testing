-- Purpose: clean only debug/test data created for local development scenarios.
-- Scope guard: only rows explicitly tagged with DEBUG_SCENARIO_% or user accounts under @test.local.
-- Forbidden: broad deletes or updates that could affect shared production-like records.

BEGIN;

DO $$
BEGIN
    -- Remove assignment history only for assignments linked to debug orders.
    IF to_regclass('public.courier_assignments') IS NOT NULL
       AND to_regclass('public.orders') IS NOT NULL THEN
        EXECUTE $sql$
            DELETE FROM assignment_history
            WHERE assignment_id IN (
                SELECT ca.id
                FROM courier_assignments ca
                JOIN orders o ON o.id = ca.order_id
                WHERE o.comment LIKE 'DEBUG_SCENARIO_%'
            )
        $sql$;

        EXECUTE $sql$
            DELETE FROM courier_assignments
            WHERE order_id IN (
                SELECT id FROM orders WHERE comment LIKE 'DEBUG_SCENARIO_%'
            )
        $sql$;
    END IF;

    -- Remove route stops only for debug orders.
    IF to_regclass('public.route_stops') IS NOT NULL
       AND to_regclass('public.orders') IS NOT NULL THEN
        EXECUTE $sql$
            DELETE FROM route_stops
            WHERE order_id IN (
                SELECT id FROM orders WHERE comment LIKE 'DEBUG_SCENARIO_%'
            )
        $sql$;
    END IF;

    -- Remove debug routes for courier profiles tagged with DEBUG_SCENARIO_.
    IF to_regclass('public.courier_routes') IS NOT NULL
       AND to_regclass('public.courier_profiles') IS NOT NULL THEN
        EXECUTE $sql$
            DELETE FROM courier_routes
            WHERE courier_id IN (
                SELECT id FROM courier_profiles WHERE notes LIKE 'DEBUG_SCENARIO_%'
            )
        $sql$;
    END IF;

    -- Remove debug orders by explicit comment marker.
    IF to_regclass('public.orders') IS NOT NULL THEN
        EXECUTE $sql$
            DELETE FROM orders
            WHERE comment LIKE 'DEBUG_SCENARIO_%'
        $sql$;
    END IF;

    -- Remove any orders created by test.local users only.
    IF to_regclass('public.orders') IS NOT NULL
       AND to_regclass('public.users') IS NOT NULL THEN
        EXECUTE $sql$
            DELETE FROM orders
            WHERE author_id IN (
                SELECT id FROM users WHERE email LIKE '%@test.local'
            )
        $sql$;
    END IF;

    -- Remove debug contacts only by explicit debug markers.
    IF to_regclass('public.contacts') IS NOT NULL THEN
        EXECUTE $sql$
            DELETE FROM contacts
            WHERE name LIKE 'DEBUG_SCENARIO_%'
               OR phone LIKE '%DEBUG_SCENARIO_%'
               OR comment LIKE 'DEBUG_SCENARIO_%'
        $sql$;
    END IF;

    -- Remove debug addresses only by explicit debug markers.
    IF to_regclass('public.addresses') IS NOT NULL THEN
        EXECUTE $sql$
            DELETE FROM addresses
            WHERE street LIKE 'DEBUG_SCENARIO_%'
               OR apartment LIKE 'DEBUG_SCENARIO_%'
               OR entrance LIKE 'DEBUG_SCENARIO_%'
               OR comment LIKE 'DEBUG_SCENARIO_%'
        $sql$;
    END IF;

    -- Remove courier locations for debug courier profiles only.
    IF to_regclass('public.courier_locations') IS NOT NULL
       AND to_regclass('public.courier_profiles') IS NOT NULL THEN
        EXECUTE $sql$
            DELETE FROM courier_locations
            WHERE courier_id IN (
                SELECT id FROM courier_profiles WHERE notes LIKE 'DEBUG_SCENARIO_%'
            )
        $sql$;
    END IF;

    -- Remove debug courier profiles and schedules only for explicit debug markers.
    IF to_regclass('public.courier_profiles') IS NOT NULL THEN
        EXECUTE $sql$
            DELETE FROM courier_work_schedules
            WHERE courier_id IN (
                SELECT id FROM courier_profiles WHERE notes LIKE 'DEBUG_SCENARIO_%'
            )
        $sql$;

        EXECUTE $sql$
            DELETE FROM courier_profiles
            WHERE notes LIKE 'DEBUG_SCENARIO_%'
        $sql$;
    END IF;

    -- Remove employees marked as debug users only.
    IF to_regclass('public.employees') IS NOT NULL THEN
        EXECUTE $sql$
            DELETE FROM employees
            WHERE email LIKE '%@test.local'
               OR first_name LIKE 'DEBUG_SCENARIO_%'
               OR last_name LIKE 'DEBUG_SCENARIO_%'
        $sql$;
    END IF;

    -- Remove debug companies only when safely orphaned.
    IF to_regclass('public.companies') IS NOT NULL THEN
        EXECUTE $sql$
            DELETE FROM companies
            WHERE name LIKE 'DEBUG_SCENARIO_%'
              AND NOT EXISTS (
                  SELECT 1 FROM employees e WHERE e.company_id = companies.id
              )
        $sql$;
    END IF;

    -- Remove auth users created for debug scenarios only.
    IF to_regclass('public.users') IS NOT NULL THEN
        EXECUTE $sql$
            DELETE FROM confirmation_tokens
            WHERE user_id IN (
                SELECT id FROM users
                WHERE email LIKE '%@test.local'
                   OR first_name LIKE 'DEBUG_SCENARIO_%'
                   OR last_name LIKE 'DEBUG_SCENARIO_%'
            )
        $sql$;

        EXECUTE $sql$
            DELETE FROM users
            WHERE email LIKE '%@test.local'
               OR first_name LIKE 'DEBUG_SCENARIO_%'
               OR last_name LIKE 'DEBUG_SCENARIO_%'
        $sql$;
    END IF;
END $$;

COMMIT;
