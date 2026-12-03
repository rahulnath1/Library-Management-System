
-- ============================================
-- LIBRARY MANAGEMENT SYSTEM
-- File: 02_create_tables.sql
-- Database: library_management_system
-- MySQL Version: 8.0
-- Total Tables: 9
-- ============================================

USE library_management_system;

-- 1. USERS
CREATE TABLE users (
    user_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    phone VARCHAR(15),
    role ENUM('admin', 'librarian', 'member') NOT NULL,
    member_type ENUM('student', 'faculty') DEFAULT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_users_member_type
    CHECK (
        (role = 'member' AND member_type IS NOT NULL)
        OR
        (role IN ('admin', 'librarian') AND member_type IS NULL)
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- 2. CATEGORIES
CREATE TABLE categories (
    category_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    category_name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(255)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- 3. AUTHORS
CREATE TABLE authors (
    author_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    author_name VARCHAR(150) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- 4. BOOKS
CREATE TABLE books (
    book_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    isbn VARCHAR(20) UNIQUE,
    title VARCHAR(200) NOT NULL,
    publication_year SMALLINT UNSIGNED,
    category_id INT UNSIGNED,

    CONSTRAINT fk_books_category
    FOREIGN KEY (category_id)
    REFERENCES categories(category_id)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- 5. BOOK_AUTHORS
-- Handles the many-to-many relationship
-- between books and authors.
CREATE TABLE book_authors (
    book_id INT UNSIGNED NOT NULL,
    author_id INT UNSIGNED NOT NULL,

    PRIMARY KEY (book_id, author_id),

    CONSTRAINT fk_book_authors_book
    FOREIGN KEY (book_id)
    REFERENCES books(book_id)
    ON UPDATE CASCADE
    ON DELETE CASCADE,

    CONSTRAINT fk_book_authors_author
    FOREIGN KEY (author_id)
    REFERENCES authors(author_id)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- 6. BOOK_COPIES
-- Each row represents one physical copy of a book.
CREATE TABLE book_copies (
    copy_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    book_id INT UNSIGNED NOT NULL,
    accession_number VARCHAR(40) NOT NULL UNIQUE,
    status ENUM('available', 'issued', 'maintenance')
        NOT NULL DEFAULT 'available',

    CONSTRAINT fk_book_copies_book
    FOREIGN KEY (book_id)
    REFERENCES books(book_id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- 7. LOANS
-- Stores book issue and return history.
CREATE TABLE loans (
    loan_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    copy_id INT UNSIGNED NOT NULL,
    member_id INT UNSIGNED NOT NULL,
    issued_by INT UNSIGNED NOT NULL,
    issue_date DATE NOT NULL,
    due_date DATE NOT NULL,
    return_date DATE DEFAULT NULL,

    CONSTRAINT chk_loans_due_date
    CHECK (due_date > issue_date),

    CONSTRAINT chk_loans_return_date
    CHECK (
        return_date IS NULL OR return_date >= issue_date
    ),

    CONSTRAINT fk_loans_copy
    FOREIGN KEY (copy_id)
    REFERENCES book_copies(copy_id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,

    CONSTRAINT fk_loans_member
    FOREIGN KEY (member_id)
    REFERENCES users(user_id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,

    CONSTRAINT fk_loans_issued_by
    FOREIGN KEY (issued_by)
    REFERENCES users(user_id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- 8. RESERVATIONS
CREATE TABLE reservations (
    reservation_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    member_id INT UNSIGNED NOT NULL,
    book_id INT UNSIGNED NOT NULL,
    reservation_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status ENUM('pending', 'fulfilled', 'cancelled')
        NOT NULL DEFAULT 'pending',

    CONSTRAINT fk_reservations_member
    FOREIGN KEY (member_id)
    REFERENCES users(user_id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,

    CONSTRAINT fk_reservations_book
    FOREIGN KEY (book_id)
    REFERENCES books(book_id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- 9. FINES
CREATE TABLE fines (
    fine_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    loan_id INT UNSIGNED NOT NULL UNIQUE,
    amount DECIMAL(8,2) NOT NULL,
    paid_amount DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    fine_date DATE NOT NULL,

    CONSTRAINT chk_fines_amount
    CHECK (amount > 0),

    CONSTRAINT chk_fines_paid_amount
    CHECK (
        paid_amount >= 0 AND paid_amount <= amount
    ),

    CONSTRAINT fk_fines_loan
    FOREIGN KEY (loan_id)
    REFERENCES loans(loan_id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- END OF TABLE CREATION
-- Total: 9 tables
-- ============================================
