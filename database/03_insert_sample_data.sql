-- Sample data for library_management_system.
-- Run this seed script only once after 01_create_database.sql and 02_create_tables.sql.
-- Explicit IDs make the examples below easy to follow; rerunning will cause duplicate-key errors.
USE library_management_system;

-- One admin, two librarians, and four student/faculty members.
INSERT INTO users (user_id, full_name, email, phone, role, member_type) VALUES
    (1, 'Library Admin', 'admin@library.example', '+1-555-0100', 'admin', NULL),
    (2, 'Priya Shah', 'priya.shah@library.example', '+1-555-0101', 'librarian', NULL),
    (3, 'Omar Khan', 'omar.khan@library.example', '+1-555-0102', 'librarian', NULL),
    (4, 'Asha Patel', 'asha.patel@college.example', '+1-555-0103', 'member', 'student'),
    (5, 'Daniel Kim', 'daniel.kim@college.example', '+1-555-0104', 'member', 'student'),
    (6, 'Mina Garcia', 'mina.garcia@college.example', '+1-555-0105', 'member', 'faculty'),
    (7, 'Ravi Singh', 'ravi.singh@college.example', '+1-555-0106', 'member', 'faculty');

-- Five categories: three books are assigned to each category below.
INSERT INTO categories (category_id, category_name, description) VALUES
    (1, 'Programming', 'Programming languages, software construction, and practice'),
    (2, 'Computer Science', 'Algorithms, computing concepts, and computer networks'),
    (3, 'Self Development', 'Personal effectiveness, habits, and focused work'),
    (4, 'Fiction', 'Novels and other imaginative literature'),
    (5, 'Science', 'Popular science and scientific ideas');

-- Fifteen well-known titles, with ISBNs stored as text and publication years.
INSERT INTO books (book_id, isbn, title, publication_year, category_id) VALUES
    (1, '9780132350884', 'Clean Code: A Handbook of Agile Software Craftsmanship', 2008, 1),
    (2, '9780135957059', 'The Pragmatic Programmer', 2019, 1),
    (3, '9781718502703', 'Python Crash Course', 2023, 1),
    (4, '9780262046305', 'Introduction to Algorithms', 2022, 2),
    (5, '9780137909100', 'Code: The Hidden Language of Computer Hardware and Software', 2022, 2),
    (6, '9780136681557', 'Computer Networking: A Top-Down Approach', 2021, 2),
    (7, '9780735211292', 'Atomic Habits', 2018, 3),
    (8, '9781455586691', 'Deep Work', 2016, 3),
    (9, '9781982137274', 'The 7 Habits of Highly Effective People', 2020, 3),
    (10, '9780451524935', 'Nineteen Eighty-Four', 1949, 4),
    (11, '9780141439518', 'Pride and Prejudice', 1813, 4),
    (12, '9780441172719', 'Dune', 1965, 4),
    (13, '9780345539434', 'Cosmos', 1980, 5),
    (14, '9780553380163', 'A Brief History of Time', 1988, 5),
    (15, '9780198788607', 'The Selfish Gene', 1976, 5);

-- Author details are stored once and linked to books through book_authors.
INSERT INTO authors (author_id, author_name) VALUES
    (1, 'Robert C. Martin'),
    (2, 'Andrew Hunt'),
    (3, 'David Thomas'),
    (4, 'Eric Matthes'),
    (5, 'Thomas H. Cormen'),
    (6, 'Charles E. Leiserson'),
    (7, 'Ronald L. Rivest'),
    (8, 'Clifford Stein'),
    (9, 'Charles Petzold'),
    (10, 'James F. Kurose'),
    (11, 'Keith W. Ross'),
    (12, 'James Clear'),
    (13, 'Cal Newport'),
    (14, 'Stephen R. Covey'),
    (15, 'George Orwell'),
    (16, 'Jane Austen'),
    (17, 'Frank Herbert'),
    (18, 'Carl Sagan'),
    (19, 'Stephen Hawking'),
    (20, 'Richard Dawkins');

INSERT INTO book_authors (book_id, author_id) VALUES
    (1, 1),
    (2, 2), (2, 3),
    (3, 4),
    (4, 5), (4, 6), (4, 7), (4, 8),
    (5, 9),
    (6, 10), (6, 11),
    (7, 12),
    (8, 13),
    (9, 14),
    (10, 15),
    (11, 16),
    (12, 17),
    (13, 18),
    (14, 19),
    (15, 20);

-- Two physical copies per book, each with a unique accession number.
-- Copies 1, 3, 23, and 24 are currently issued by the loan rows below.
INSERT INTO book_copies (copy_id, book_id, accession_number, status) VALUES
    (1, 1, 'LMS-2026-001', 'issued'),
    (2, 1, 'LMS-2026-002', 'available'),
    (3, 2, 'LMS-2026-003', 'issued'),
    (4, 2, 'LMS-2026-004', 'available'),
    (5, 3, 'LMS-2026-005', 'available'),
    (6, 3, 'LMS-2026-006', 'available'),
    (7, 4, 'LMS-2026-007', 'available'),
    (8, 4, 'LMS-2026-008', 'available'),
    (9, 5, 'LMS-2026-009', 'available'),
    (10, 5, 'LMS-2026-010', 'available'),
    (11, 6, 'LMS-2026-011', 'available'),
    (12, 6, 'LMS-2026-012', 'available'),
    (13, 7, 'LMS-2026-013', 'available'),
    (14, 7, 'LMS-2026-014', 'available'),
    (15, 8, 'LMS-2026-015', 'available'),
    (16, 8, 'LMS-2026-016', 'available'),
    (17, 9, 'LMS-2026-017', 'available'),
    (18, 9, 'LMS-2026-018', 'available'),
    (19, 10, 'LMS-2026-019', 'available'),
    (20, 10, 'LMS-2026-020', 'available'),
    (21, 11, 'LMS-2026-021', 'available'),
    (22, 11, 'LMS-2026-022', 'available'),
    (23, 12, 'LMS-2026-023', 'issued'),
    (24, 12, 'LMS-2026-024', 'issued'),
    (25, 13, 'LMS-2026-025', 'available'),
    (26, 13, 'LMS-2026-026', 'available'),
    (27, 14, 'LMS-2026-027', 'available'),
    (28, 14, 'LMS-2026-028', 'available'),
    (29, 15, 'LMS-2026-029', 'available'),
    (30, 15, 'LMS-2026-030', 'available');

-- Four active loans and one returned loan; each active loan has a 14-day term.
INSERT INTO loans
    (loan_id, copy_id, member_id, issued_by, issue_date, due_date, return_date)
VALUES
    (1, 1, 4, 2, '2026-11-23', '2026-12-07', NULL),
    (2, 3, 5, 2, '2026-11-25', '2026-12-09', NULL),
    (3, 19, 6, 3, '2026-11-01', '2026-11-15', '2026-11-18'),
    (4, 23, 7, 3, '2026-11-27', '2026-12-11', NULL),
    (5, 24, 6, 2, '2026-11-28', '2026-12-12', NULL);

-- Loan 3 was returned three calendar days late; the member has paid part of the fine.
INSERT INTO fines (fine_id, loan_id, amount, paid_amount, fine_date) VALUES
    (1, 3, 15.00, 5.00, '2026-11-18');

-- Both copies of Dune are issued, so the member can reserve that book.
INSERT INTO reservations
    (reservation_id, member_id, book_id, reservation_date, status)
VALUES
    (1, 4, 12, '2026-11-29 10:30:00', 'pending');
