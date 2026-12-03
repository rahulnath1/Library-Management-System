
-- ============================================
-- LIBRARY MANAGEMENT SYSTEM
-- File: 05_queries.sql
-- Demonstration of SQL queries
-- ============================================

USE library_management_system;


-- 1. BASIC SELECT
SELECT * FROM books;

-- 2. WHERE
SELECT *
FROM books
WHERE publication_year > 2000;

-- 3. DISTINCT
SELECT DISTINCT category_id
FROM books;

-- 4. ORDER BY
SELECT title, publication_year
FROM books
ORDER BY title ASC;


-- 5. INNER JOIN
-- Display loan details with member and book names.
SELECT
    l.loan_id,
    u.full_name AS member_name,
    b.title AS book_title,
    l.issue_date,
    l.due_date,
    l.return_date
FROM loans l
INNER JOIN users u ON u.user_id = l.member_id
INNER JOIN book_copies bc ON bc.copy_id = l.copy_id
INNER JOIN books b ON b.book_id = bc.book_id
ORDER BY l.issue_date DESC;


-- 6. LEFT JOIN
-- Display all books and their available copy counts.
SELECT
    b.book_id,
    b.title,
    COUNT(
        CASE WHEN bc.status = 'available'
        THEN bc.copy_id END
    ) AS available_copies
FROM books b
LEFT JOIN book_copies bc ON bc.book_id = b.book_id
GROUP BY b.book_id, b.title
ORDER BY b.title;


-- 7. RIGHT JOIN
-- Display all categories, even if they have no books.
SELECT
    c.category_name,
    b.title
FROM books b
RIGHT JOIN categories c
ON c.category_id = b.category_id
ORDER BY c.category_name, b.title;


-- 8. AGGREGATE FUNCTIONS
SELECT
    COUNT(*) AS total_books,
    MIN(publication_year) AS oldest_publication,
    MAX(publication_year) AS newest_publication,
    AVG(publication_year) AS average_publication_year
FROM books;


-- 9. GROUP BY AND HAVING
-- Find members who have borrowed at least one book.
SELECT
    u.user_id,
    u.full_name,
    COUNT(l.loan_id) AS total_loans
FROM users u
INNER JOIN loans l ON l.member_id = u.user_id
GROUP BY u.user_id, u.full_name
HAVING COUNT(l.loan_id) >= 1
ORDER BY total_loans DESC;


-- 10. SUBQUERY
-- Find books for which all copies are unavailable.
SELECT b.book_id, b.title
FROM books b
WHERE EXISTS (
    SELECT 1
    FROM book_copies bc
    WHERE bc.book_id = b.book_id
)
AND NOT EXISTS (
    SELECT 1
    FROM book_copies bc
    WHERE bc.book_id = b.book_id
      AND bc.status = 'available'
);


-- 11. FINE BALANCE
SELECT
    fine_id,
    loan_id,
    amount,
    paid_amount,
    amount - paid_amount AS balance_due
FROM fines
ORDER BY fine_date DESC;


-- 12. INSERT EXAMPLE
-- Demonstration: insert a new category.
-- Run only if this category does not already exist.

-- INSERT INTO categories (category_name, description)
-- VALUES ('Reference', 'Reference and research books');


-- 13. UPDATE EXAMPLE
-- Demonstration: update a member's phone number.

-- UPDATE users
-- SET phone = '+91-9000000000'
-- WHERE user_id = 4;


-- 14. DELETE EXAMPLE
-- Demonstration: delete an unused category.
-- Only run if category_id 99 exists and has no books.

-- DELETE FROM categories
-- WHERE category_id = 99;


-- ============================================
-- END OF SQL QUERIES
-- ============================================
