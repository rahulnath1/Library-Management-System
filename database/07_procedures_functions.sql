
USE library_management_system;

DELIMITER $$

-- ==========================================
-- PART 1: FUNCTION
-- ==========================================

-- Calculate a fine of ₹5 per overdue calendar day.
CREATE FUNCTION calculate_fine(
    p_due_date DATE,
    p_return_date DATE
)
RETURNS DECIMAL(8,2)
DETERMINISTIC
NO SQL
BEGIN
    RETURN GREATEST(
        COALESCE(DATEDIFF(p_return_date, p_due_date), 0),
        0
    ) * 5.00;
END$$


-- ==========================================
-- PART 2: PROCEDURE TO ISSUE A BOOK
-- ==========================================

CREATE PROCEDURE issue_book(
    IN p_copy_id INT UNSIGNED,
    IN p_member_id INT UNSIGNED,
    IN p_issued_by INT UNSIGNED
)
BEGIN
    DECLARE v_copy_status VARCHAR(20) DEFAULT NULL;
    DECLARE v_member_role VARCHAR(20) DEFAULT NULL;
    DECLARE v_member_active BOOLEAN DEFAULT FALSE;
    DECLARE v_active_loans INT DEFAULT 0;
    DECLARE v_issuer_count INT DEFAULT 0;
    DECLARE v_not_found BOOLEAN DEFAULT FALSE;

    -- Handle missing records.
    DECLARE CONTINUE HANDLER FOR NOT FOUND
        SET v_not_found = TRUE;

    -- Roll back if any SQL error occurs.
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    -- Check and lock the requested book copy.
    SELECT status
    INTO v_copy_status
    FROM book_copies
    WHERE copy_id = p_copy_id
    FOR UPDATE;

    IF v_not_found OR v_copy_status <> 'available' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Book copy does not exist or is unavailable';
    END IF;

    -- Check and lock the borrower.
    SET v_not_found = FALSE;

    SELECT role, is_active
    INTO v_member_role, v_member_active
    FROM users
    WHERE user_id = p_member_id
    FOR UPDATE;

    IF v_not_found
       OR v_member_role <> 'member'
       OR v_member_active = FALSE THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Invalid or inactive borrower';
    END IF;

    -- Check the member's active loan count.
    SELECT COUNT(*)
    INTO v_active_loans
    FROM loans
    WHERE member_id = p_member_id
      AND return_date IS NULL;

    IF v_active_loans >= 3 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Member cannot have more than three active loans';
    END IF;

    -- Check the issuing staff member.
    SELECT COUNT(*)
    INTO v_issuer_count
    FROM users
    WHERE user_id = p_issued_by
      AND role IN ('admin', 'librarian')
      AND is_active = TRUE;

    IF v_issuer_count = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Issuer must be an active admin or librarian';
    END IF;

    -- Create the loan with a 14-day return period.
    INSERT INTO loans (
        copy_id,
        member_id,
        issued_by,
        issue_date,
        due_date
    )
    VALUES (
        p_copy_id,
        p_member_id,
        p_issued_by,
        CURRENT_DATE,
        DATE_ADD(CURRENT_DATE, INTERVAL 14 DAY)
    );

    -- Update the physical copy status.
    UPDATE book_copies
    SET status = 'issued'
    WHERE copy_id = p_copy_id;

    COMMIT;
END$$


-- ==========================================
-- PART 3: PROCEDURE TO RETURN A BOOK
-- ==========================================

CREATE PROCEDURE return_book(
    IN p_loan_id INT UNSIGNED
)
BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    -- Mark the loan as returned.
    UPDATE loans
    SET return_date = CURRENT_DATE
    WHERE loan_id = p_loan_id
      AND return_date IS NULL;

    IF ROW_COUNT() = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Loan does not exist or is already returned';
    END IF;

    -- The AFTER UPDATE trigger will handle the copy status and fine.
    COMMIT;
END$$

DELIMITER ;
