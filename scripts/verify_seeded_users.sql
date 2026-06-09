-- Database Verification Auto-Bypass (Trigger)
-- For use during automated frontend seeding.
-- Database: auth_db
-- User: auth_svc
-- Password: auth_secret
-- Port: 5432 (or 5433 depending on mapping)

-- 1. Create the trigger function
CREATE OR REPLACE FUNCTION auto_verify_test_users()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.email LIKE '%@test.com' OR NEW.email = 'your_email@test.com' THEN
        NEW.is_email_verified := TRUE;
        NEW.is_active := TRUE;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 2. Drop the trigger if it already exists (to avoid errors if re-run)
DROP TRIGGER IF EXISTS trg_auto_verify_test_users ON users;

-- 3. Create the trigger to execute BEFORE INSERT on the users table
CREATE TRIGGER trg_auto_verify_test_users
BEFORE INSERT ON users
FOR EACH ROW
EXECUTE FUNCTION auto_verify_test_users();

-- 4. Update any existing test users just in case
UPDATE users
SET is_email_verified = TRUE,
    is_active = TRUE
WHERE email LIKE '%@test.com' 
   OR email = 'your_email@test.com';

-- Verification query
-- SELECT id, email, is_email_verified, is_active FROM users WHERE email LIKE '%@test.com';
