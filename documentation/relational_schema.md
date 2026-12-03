# Relational Schema and Normalization

This document describes the nine-table schema defined by `02_create_tables.sql`, the additional check constraint in `04_constraints.sql`, and the authentication column added by `10_add_authentication.sql`. The migration adds a column to `users`; it does not add a table.

All nine tables in `02_create_tables.sql` use InnoDB, `utf8mb4`, and the `utf8mb4_unicode_ci` collation. `PK` means primary key, `FK` foreign key, and `UK` unique key. “No explicit default” means that the column definition has no `DEFAULT` clause. All IDs are `INT UNSIGNED`; none are `BIGINT`.

## Tables and columns

### `users`

| Column | MySQL type | NULL? | Default / generation | Key or constraint |
|---|---|---:|---|---|
| `user_id` | `INT UNSIGNED` | No | `AUTO_INCREMENT` | PK |
| `full_name` | `VARCHAR(100)` | No | No explicit default | |
| `email` | `VARCHAR(150)` | No | No explicit default | UK |
| `phone` | `VARCHAR(15)` | Yes | No explicit default | |
| `role` | `ENUM('admin','librarian','member')` | No | No explicit default | |
| `member_type` | `ENUM('student','faculty')` | Yes | `NULL` | |
| `is_active` | `BOOLEAN` | No | `TRUE` | |
| `created_at` | `DATETIME` | No | `CURRENT_TIMESTAMP` | |
| `password_hash` | `VARCHAR(255)` | Yes | No explicit default | Added by `10_add_authentication.sql` |

`chk_users_member_type` requires members to have a member type and admins or librarians to have `member_type IS NULL`. The column is added conditionally by the authentication migration only when it is missing.

### `categories`

| Column | MySQL type | NULL? | Default / generation | Key or constraint |
|---|---|---:|---|---|
| `category_id` | `INT UNSIGNED` | No | `AUTO_INCREMENT` | PK |
| `category_name` | `VARCHAR(100)` | No | No explicit default | UK |
| `description` | `VARCHAR(255)` | Yes | No explicit default | |

### `authors`

| Column | MySQL type | NULL? | Default / generation | Key or constraint |
|---|---|---:|---|---|
| `author_id` | `INT UNSIGNED` | No | `AUTO_INCREMENT` | PK |
| `author_name` | `VARCHAR(150)` | No | No explicit default | |

### `books`

| Column | MySQL type | NULL? | Default / generation | Key or constraint |
|---|---|---:|---|---|
| `book_id` | `INT UNSIGNED` | No | `AUTO_INCREMENT` | PK |
| `isbn` | `VARCHAR(20)` | Yes | No explicit default | UK |
| `title` | `VARCHAR(200)` | No | No explicit default | |
| `publication_year` | `SMALLINT UNSIGNED` | Yes | No explicit default | |
| `category_id` | `INT UNSIGNED` | Yes | No explicit default | FK to `categories.category_id` |

`chk_books_publication_year`, added in `04_constraints.sql`, permits `NULL` or a value from 1 through 9999.

### `book_authors`

| Column | MySQL type | NULL? | Default / generation | Key or constraint |
|---|---|---:|---|---|
| `book_id` | `INT UNSIGNED` | No | No explicit default | Part of composite PK; FK to `books.book_id` |
| `author_id` | `INT UNSIGNED` | No | No explicit default | Part of composite PK; FK to `authors.author_id` |

The composite primary key is `(book_id, author_id)` and prevents the same author/book link from being stored twice.

### `book_copies`

| Column | MySQL type | NULL? | Default / generation | Key or constraint |
|---|---|---:|---|---|
| `copy_id` | `INT UNSIGNED` | No | `AUTO_INCREMENT` | PK |
| `book_id` | `INT UNSIGNED` | No | No explicit default | FK to `books.book_id` |
| `accession_number` | `VARCHAR(40)` | No | No explicit default | UK |
| `status` | `ENUM('available','issued','maintenance')` | No | `'available'` | |

### `loans`

| Column | MySQL type | NULL? | Default / generation | Key or constraint |
|---|---|---:|---|---|
| `loan_id` | `INT UNSIGNED` | No | `AUTO_INCREMENT` | PK |
| `copy_id` | `INT UNSIGNED` | No | No explicit default | FK to `book_copies.copy_id` |
| `member_id` | `INT UNSIGNED` | No | No explicit default | FK to `users.user_id` |
| `issued_by` | `INT UNSIGNED` | No | No explicit default | FK to `users.user_id` |
| `issue_date` | `DATE` | No | No explicit default | |
| `due_date` | `DATE` | No | No explicit default | |
| `return_date` | `DATE` | Yes | `NULL` | |

`chk_loans_due_date` requires `due_date > issue_date`. `chk_loans_return_date` permits a null return date or requires `return_date >= issue_date`.

### `reservations`

| Column | MySQL type | NULL? | Default / generation | Key or constraint |
|---|---|---:|---|---|
| `reservation_id` | `INT UNSIGNED` | No | `AUTO_INCREMENT` | PK |
| `member_id` | `INT UNSIGNED` | No | No explicit default | FK to `users.user_id` |
| `book_id` | `INT UNSIGNED` | No | No explicit default | FK to `books.book_id` |
| `reservation_date` | `DATETIME` | No | `CURRENT_TIMESTAMP` | |
| `status` | `ENUM('pending','fulfilled','cancelled')` | No | `'pending'` | |

### `fines`

| Column | MySQL type | NULL? | Default / generation | Key or constraint |
|---|---|---:|---|---|
| `fine_id` | `INT UNSIGNED` | No | `AUTO_INCREMENT` | PK |
| `loan_id` | `INT UNSIGNED` | No | No explicit default | UK; FK to `loans.loan_id` |
| `amount` | `DECIMAL(8,2)` | No | No explicit default | |
| `paid_amount` | `DECIMAL(8,2)` | No | `0.00` | |
| `fine_date` | `DATE` | No | No explicit default | |

`chk_fines_amount` requires `amount > 0`. `chk_fines_paid_amount` requires `paid_amount >= 0 AND paid_amount <= amount`. Because `loan_id` is unique in `fines`, a loan can have at most one fine row.

## Constraints by SQL file

### `02_create_tables.sql`

- Defines all nine tables, their primary keys, and the unique constraints on `users.email`, `categories.category_name`, `books.isbn`, `book_copies.accession_number`, and `fines.loan_id`.
- Defines the foreign keys and delete/update actions described below.
- Defines `chk_users_member_type`, `chk_loans_due_date`, `chk_loans_return_date`, `chk_fines_amount`, and `chk_fines_paid_amount`.
- Defines the `ENUM` domains and the explicit defaults shown in the column tables.

### `04_constraints.sql`

- Adds only `chk_books_publication_year`; `NULL` is allowed, otherwise the value must be between 1 and 9999.

### `10_add_authentication.sql`

- Conditionally adds `users.password_hash VARCHAR(255) NULL` when the column is not already present.
- Adds no table, key, foreign key, unique constraint, default, or check constraint.

MySQL enforces `CHECK` constraints beginning with version 8.0.16.

## Relationships and foreign keys

- **Categories to books:** a book may have no category or one category; a category may be referenced by many books. The foreign key uses `ON UPDATE CASCADE ON DELETE SET NULL`.
- **Books to authors:** many-to-many through `book_authors`. Each link references one book and one author. Both foreign keys use `ON UPDATE CASCADE ON DELETE CASCADE`.
- **Books to copies:** a book may have many copies; each copy references one book. The foreign key uses `ON UPDATE CASCADE ON DELETE RESTRICT`.
- **Copies to loans:** a copy may be referenced by multiple loan records over time; each loan references one copy. The foreign key uses `ON UPDATE CASCADE ON DELETE RESTRICT`.
- **Users to loans:** both `member_id` and `issued_by` reference `users.user_id`; each loan has one value for each role. Both foreign keys use `ON UPDATE CASCADE ON DELETE RESTRICT`. These foreign keys do not check the referenced users' roles.
- **Users and books to reservations:** each reservation references one user and one book; either may be referenced by many reservations. Both foreign keys use `ON UPDATE CASCADE ON DELETE RESTRICT`.
- **Loans to fines:** a loan may have no fine or one fine; each fine references one loan. The foreign key uses `ON UPDATE CASCADE ON DELETE RESTRICT`, and the unique `fines.loan_id` prevents a second fine row for that loan.

## Schema-level rules and limits

- Each physical copy has a unique accession number, and its status is limited to the three values in the `book_copies.status` enum.
- Reservation status and user role/member type are limited to their declared enum values; the user/member-type pairing is also checked.
- Loan date checks enforce the due-date and return-date ordering described above.
- Fine amount must be positive, and `paid_amount` cannot be negative or exceed `amount`.
- The foreign keys alone do not ensure that `loans.member_id` identifies a member or that `loans.issued_by` identifies an administrator or librarian.
- These table definitions do not declare a unique constraint limiting a copy to one active loan at a time. Routine and trigger behavior is defined in other SQL files, not by these table constraints.
- A reservation has no foreign-key column linking it to a particular loan. `fines.paid_amount` stores the paid total; these nine tables do not include individual fine-payment records.

## Normalization

### First Normal Form (1NF)

Columns hold single values. Authors are not stored as a list in a book row; each book/author association has its own `book_authors` row. Physical copies and loan records also have separate rows.

### Second Normal Form (2NF)

Every non-key attribute depends on the whole key. The only composite primary key is `(book_id, author_id)` in `book_authors`, which has no non-key attributes.

### Third Normal Form (3NF)

Non-key attributes describe the key, rather than another non-key attribute. Author names, category names, catalogue details, copy status, loan events, reservations, and fine totals are stored in their respective relations instead of being repeated in one combined table.
