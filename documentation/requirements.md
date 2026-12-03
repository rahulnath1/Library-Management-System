# Requirements and Project Scope

## Project purpose

The Library Management System is a college DBMS minor project. Its purpose is to demonstrate relational database design and MySQL concepts through a library catalogue, physical-copy circulation, reservations, and fine tracking, supported by a simple role-based web application.

## Original database requirements

The original project brief called for managing admin, librarian, student/faculty member, book, author, category, physical-copy, loan, reservation, and fine information. It also aimed to demonstrate library reports and common DBMS topics such as keys, constraints, normalization, joins, subqueries, views, indexes, stored routines, triggers, and transactions.

The initial brief included publisher records and a separate fine-payment entity. These are not part of the final simplified schema: there is no publisher table, and fine payments update `fines.paid_amount` rather than storing individual payment records. Reporting is provided as dashboard statistics and Admin recent activity; there is no separate report-builder module.

## Final database schema

The final database contains exactly these nine tables:

1. `users` — admin, librarian, and member accounts. `role` distinguishes the three roles; members use `member_type` (`student` or `faculty`). The authentication migration adds nullable `password_hash` to this table.
2. `categories` — book categories.
3. `authors` — author names.
4. `books` — catalogue information for a title.
5. `book_authors` — associative table linking books and authors.
6. `book_copies` — individual physical copies, with accession number and status.
7. `loans` — issue and return records.
8. `reservations` — member requests for books.
9. `fines` — fine amount, amount paid, and fine date.

A book title is distinct from its physical copies. The database design, keys, constraints, relationships, and normalization are described in [relational_schema.md](relational_schema.md) and [er_diagram.md](er_diagram.md).

## Implemented application

### Technology and authentication

- MySQL 8.0 with the existing `mysql2/promise` connection.
- Node.js and Express backend.
- HTML, CSS, and vanilla JavaScript frontend.
- `bcryptjs` password hashing and JWT authentication.
- Authenticated API routes enforce Admin, Librarian, or Member roles. The role comes from the signed-in account; users cannot select a role at login.

### Admin

- Dashboard with live totals for books, copies, registered users, active loans, pending reservations, outstanding fines, and recent activity.
- Search, add, edit, and delete catalogue books; view and manage their physical copies.
- Search and manage user accounts, including creating librarian and member accounts.
- Search and filter loans; issue copies and process returns.
- Search reservations and filter by status. A pending reservation can be cancelled or fulfilled after a matching active loan exists.
- Search and filter fines; record full or partial payments by updating `fines.paid_amount`.

### Librarian

- Dashboard summary of catalogue, available-copy, member, active-loan, and overdue-loan counts.
- Search the catalogue and view available physical copies.
- Search active and overdue loans, issue books to members, and process returns.
- Search and view basic member account details.

### Member

- Personal dashboard showing active loans, pending reservations, and outstanding fine balance.
- Browse and search books; view available physical copies.
- Place a reservation when no copy of that book is available.
- View personal reservations, active and returned loans, and fine records.
- Member loan, reservation, and fine queries are scoped to the authenticated member. Online fine payments are not implemented.

## Implemented business rules

The following rules are supported by the current SQL or application code:

- `issue_book` requires an available copy, an active member, and an active Admin or Librarian issuer. It limits a member to three active loans, sets a 14-day due date, and marks the copy issued.
- `return_book` records a return. The return trigger makes the copy available and creates a fine when the return is late.
- `calculate_fine` charges INR 5 per overdue calendar day.
- The reservation trigger requires an active member and rejects a reservation if any copy is available.
- The schema limits a loan to at most one fine and constrains fine amounts and paid amounts.
- Loan records are updated on return rather than deleted, preserving their history.

## DBMS concepts demonstrated

- Primary keys, foreign keys, composite keys, unique constraints, `NOT NULL`, defaults, enum domains, and `CHECK` constraints.
- 1NF, 2NF, and 3NF as described for the relational design in [relational_schema.md](relational_schema.md).
- SQL query examples with inner, left, and right joins; aggregates; `GROUP BY`; `HAVING`; and subqueries.
- Views: `available_books` and `active_loans`.
- Indexes for book-title lookup, member loan lookup, and reservation lookup.
- Stored function: `calculate_fine`.
- Stored procedures: `issue_book` and `return_book`.
- Triggers for reservation validation and loan-return copy/fine handling.
- Transactions with `COMMIT` and `ROLLBACK`.

The current transaction examples do not demonstrate `SAVEPOINT`. The project is intended as a college DBMS demonstration, not as a production library platform.
