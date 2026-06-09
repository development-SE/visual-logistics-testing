-- Purpose: bypass email verification for local/dev scenario users only.
-- Allowed usage: email verification and account activation for API-created test users.
-- Forbidden: global user updates or any assignment/delivery lifecycle mutation.

BEGIN;

UPDATE users
SET is_email_verified = TRUE,
    is_active = TRUE,
    updated_at = NOW()
WHERE email LIKE '%@test.local'
   OR first_name LIKE 'DEBUG_SCENARIO_%'
   OR last_name LIKE 'DEBUG_SCENARIO_%';

COMMIT;
