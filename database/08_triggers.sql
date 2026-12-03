
USE library_management_system;

DELIMITER $$

-- ==========================================
-- TRIGGER 1: VALIDATE BOOK RESERVATION
-- ==========================================

CREATE TRIGGER before_reservation_insert
BEFORE INSERT ON reservations
FOR EACH ROW
BEGIN
    DECLARE v_member_count INT DEFAULT 0;
    DECLARE v_book_count INT DEFAULT 0;
    DECLARE v_available_count INT DEFAULT 0;

    -- Check whether the member is active.
    SELECT COUNT(*)
    INTO v_member_count
    FROM users
    WHERE user_id = NEW.member_id
      AND role = 'member'
      AND is_active = TRUE;

    IF v_member_count = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Reservation requires an active member';
    END IF;

    -- Check whether the book exists.
    SELECT COUNT(*)
    INTO v_book_count
    FROM books
    WHERE book_id = NEW.book_id;

    IF v_book_count = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Book does not exist';
    END IF;

    -- Check whether an available physical copy exists.
    SELECT COUNT(*)
    INTO v_available_count
    FROM book_copies
    WHERE book_id = NEW.book_id
      AND status = 'available';

    IF v_available_count > 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Reservation allowed only when no copy is available';
    END IF;
END$$


-- ==========================================
-- TRIGGER 2: PROCESS BOOK RETURN
-- ==========================================

CREATE TRIGGER after_loan_return
AFTER UPDATE ON loans
FOR EACH ROW
BEGIN
    DECLARE v_fine_amount DECIMAL(8,2);

    -- Run only when a loan changes from not returned to returned.
    IF OLD.return_date IS NULL
       AND NEW.return_date IS NOT NULL THEN

        -- Make the physical copy available again.
        UPDATE book_copies
        SET status = 'available'
        WHERE copy_id = NEW.copy_id;

        -- Calculate the overdue fine.
        SET v_fine_amount =
            calculate_fine(NEW.due_date, NEW.return_date);

        -- Create a fine only if the member returned the book late.
        IF v_fine_amount > 0 THEN
            INSERT INTO fines (
                loan_id,
                amount,
                paid_amount,
                fine_date
            )
            VALUES (
                NEW.loan_id,
                v_fine_amount,
                0.00,
                NEW.return_date
            );
        END IF;
    END IF;
END$$

DELIMITER ;
