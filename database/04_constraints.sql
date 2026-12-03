
-- ============================================
-- LIBRARY MANAGEMENT SYSTEM
-- File: 04_constraints.sql
-- Additional CHECK constraints
-- ============================================

USE library_management_system;

-- Ensure publication year is between 1 and 9999.
-- NULL is allowed for books with an unknown year.

ALTER TABLE books
ADD CONSTRAINT chk_books_publication_year
CHECK (
    publication_year IS NULL
    OR publication_year BETWEEN 1 AND 9999
);

-- ============================================
-- END OF ADDITIONAL CONSTRAINTS
-- ============================================
