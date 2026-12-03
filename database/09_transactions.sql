
USE library_management_system;

-- ==========================================
-- TRANSACTION 1: COMMIT
-- ==========================================

-- Start a transaction.
START TRANSACTION;

-- Update a member's phone number.
UPDATE users
SET phone = '+91-9999999999'
WHERE user_id = 4
  AND role = 'member';

-- Save the change permanently.
COMMIT;


-- ==========================================
-- TRANSACTION 2: ROLLBACK
-- ==========================================

-- Start another transaction.
START TRANSACTION;

-- Make a temporary phone number change.
UPDATE users
SET phone = '+91-8888888888'
WHERE user_id = 4
  AND role = 'member';

-- Cancel the change.
ROLLBACK;


-- ==========================================
-- VERIFY THE RESULT
-- ==========================================

SELECT user_id, full_name, phone
FROM users
WHERE user_id = 4;


-- ==========================================
-- STORED PROCEDURE EXAMPLES
-- ==========================================

-- Run these separately only when testing book circulation.
-- CALL issue_book(2, 4, 2);
-- CALL return_book(2);
