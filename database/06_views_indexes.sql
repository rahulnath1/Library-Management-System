
USE library_management_system;

-- ==========================================
-- PART 1: CREATE INDEXES
-- ==========================================

-- Search books quickly by title.
CREATE INDEX idx_books_title
ON books (title);

-- Find a member's active and previous loans.
CREATE INDEX idx_loans_member_return
ON loans (member_id, return_date);

-- Find reservations for a particular book and status.
CREATE INDEX idx_reservations_book_status
ON reservations (book_id, status);


-- ==========================================
-- PART 2: CREATE VIEWS
-- ==========================================

-- View 1: Show available copies of each book.
CREATE OR REPLACE VIEW available_books AS
SELECT
    b.book_id,
    b.isbn,
    b.title,
    c.category_name,
    COUNT(
        CASE
            WHEN bc.status = 'available' THEN bc.copy_id
        END
    ) AS available_copies
FROM books AS b
LEFT JOIN categories AS c
    ON c.category_id = b.category_id
LEFT JOIN book_copies AS bc
    ON bc.book_id = b.book_id
GROUP BY
    b.book_id,
    b.isbn,
    b.title,
    c.category_name;


-- View 2: Show books that are currently issued.
CREATE OR REPLACE VIEW active_loans AS
SELECT
    l.loan_id,
    l.copy_id,
    l.member_id,
    borrower.full_name AS member_name,
    b.title,
    l.issue_date,
    l.due_date
FROM loans AS l
INNER JOIN users AS borrower
    ON borrower.user_id = l.member_id
INNER JOIN book_copies AS bc
    ON bc.copy_id = l.copy_id
INNER JOIN books AS b
    ON b.book_id = bc.book_id
WHERE l.return_date IS NULL;


-- ==========================================
-- PART 3: TEST THE VIEWS
-- ==========================================

SELECT * FROM available_books;

SELECT * FROM active_loans;
