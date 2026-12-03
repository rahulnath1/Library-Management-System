# Library Management System

A college DBMS minor project that combines a MySQL 8.0 library database with a role-based web application. It demonstrates catalogue management, physical book circulation, reservations, loan history, and fine tracking using database objects and a simple web interface.

## Objectives

- Design a normalized relational database for a library using exactly nine tables.
- Demonstrate core MySQL and DBMS concepts through SQL scripts, constraints, views, indexes, routines, triggers, and transactions.
- Provide role-specific tools for administrators, librarians, and members.
- Keep book titles separate from their individual physical copies and preserve loan history.

## Technology

- MySQL 8.0 and MySQL Workbench
- Node.js (20 or later) and Express 5
- `mysql2/promise` for database access
- HTML, CSS, and vanilla JavaScript
- `bcryptjs` for password hashing and JSON Web Tokens (JWT) for authentication

## Database design

The database contains these nine tables:

| Table | Purpose |
|---|---|
| `users` | Admin, librarian, and member accounts; `role` distinguishes account types. Members also have a `member_type` of student or faculty. |
| `categories` | Book categories. |
| `authors` | Author records. |
| `books` | Catalogue records; one row represents a title, not a physical copy. |
| `book_authors` | Associative table for the many-to-many book/author relationship. |
| `book_copies` | Individual physical copies, each with a unique accession number and status. |
| `loans` | Issue and return history for physical copies. |
| `reservations` | Member requests for books. |
| `fines` | Fine amount, amount paid, and fine date for a loan. |

This simplified schema does not include separate publisher or fine-payment tables. Fine payments update `fines.paid_amount`; individual payment transactions are not retained.

## Implemented application modules

### Admin

- Live dashboard totals for books, copies, registered users, active loans, pending reservations, and outstanding fines, plus recent activity.
- Search, add, edit, and delete books and manage physical copies.
- Search and manage user accounts, including librarian and member accounts.
- View loans, issue and return books, and manage reservation statuses.
- Review fines and record full or partial payments.

### Librarian

- Dashboard summary of library and circulation activity.
- Search the catalogue and view available physical copies.
- View active and overdue loans; issue copies to members and process returns.
- Search and view basic member details.

### Member

- Personal dashboard showing active loans, pending reservations, and outstanding fine balance.
- Browse and search books and view available physical copies.
- Place reservations when a title has no available copies.
- View personal active and returned loans, reservations, and fine records.
- Members can only access their own account records. Online fine payments are not provided.

The role is taken from the authenticated account; users do not choose a role at sign-in. Admin, librarian, and member APIs are protected by role-based authorization. The frontend stores the JWT and basic account details in tab-scoped `sessionStorage`; it does not store passwords.

## DBMS concepts demonstrated

- Primary keys, foreign keys, unique keys, `NOT NULL`, `DEFAULT`, and `CHECK` constraints.
- Normalization through 1NF, 2NF, and 3NF; `book_authors` resolves the many-to-many relationship.
- `SELECT`, `INSERT`, `UPDATE`, and `DELETE`; inner, left, and right joins; aggregate queries, grouping, and subqueries.
- Views: `available_books` and `active_loans`.
- Indexes for book-title search, member loan lookup, and reservation lookup.
- Stored function: `calculate_fine`.
- Stored procedures: `issue_book` and `return_book`.
- Triggers for reservation validation and returned-copy/fine handling.
- Transactions with `COMMIT` and `ROLLBACK`; transaction examples are included in the SQL scripts.

The circulation procedures implement the 14-day loan period and three-active-loan limit. Late returns incur INR 5 per overdue calendar day. `CHECK` constraints are enforced by MySQL 8.0.16 and later.

## Project structure

```text
Library Management System/
├── database/
│   ├── 01_create_database.sql
│   ├── 02_create_tables.sql
│   ├── 03_insert_sample_data.sql
│   ├── 04_constraints.sql
│   ├── 05_queries.sql
│   ├── 06_views_indexes.sql
│   ├── 07_procedures_functions.sql
│   ├── 08_triggers.sql
│   ├── 09_transactions.sql
│   └── 10_add_authentication.sql
├── documentation/
│   ├── requirements.md
│   ├── er_diagram.md
│   └── relational_schema.md
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── routes/
│   ├── scripts/
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── css/
│   ├── js/
│   ├── dashboards/
│   │   ├── admin/
│   │   ├── librarian/
│   │   └── member/
│   └── index.html
└── README.md
```

## Database setup

In MySQL Workbench, execute the project scripts against a MySQL 8.0 server in this order:

1. `database/01_create_database.sql`
2. `database/02_create_tables.sql`
3. `database/03_insert_sample_data.sql`
4. `database/04_constraints.sql`
5. `database/05_queries.sql`
6. `database/06_views_indexes.sql`
7. `database/07_procedures_functions.sql`
8. `database/08_triggers.sql`
9. `database/09_transactions.sql`
10. `database/10_add_authentication.sql`

The last script adds the nullable `password_hash` column to the existing `users` table if it is not already present; it does not add another table. The scripts target `library_management_system` and should be applied to a fresh project database rather than repeatedly rerun. `05_queries.sql` contains query demonstrations. Review `09_transactions.sql` before executing it: its committed example changes the phone number for sample user ID 4, while its second example is rolled back.

## Backend installation and startup

From a terminal at the project root:

```powershell
Set-Location backend
npm install
Copy-Item .env.example .env
```

Edit `backend/.env` with your local MySQL connection settings. The backend requires `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, and `DB_PORT`. Set `DB_NAME` to `library_management_system`. `PORT` is optional and defaults to `3000`. Set `JWT_SECRET` to a private secret of at least 32 bytes. Keep real credentials and secrets out of source control.

After the database scripts have been applied and the environment file is configured, start the API:

```powershell
npm start
```

The API listens on port 3000 by default. From another terminal in `backend`, `npm run set-password` interactively sets a password for an existing database user; the password input is hidden and stored as a bcrypt hash.

## Frontend startup

In a second terminal at the project root:

```powershell
Set-Location frontend
python -m http.server 5500
```

Open `http://localhost:5500` in a browser. The frontend calls the API at `http://localhost:3000/api`; keep the backend running while using the application. VS Code Live Server can also serve the frontend.

## Sign-in and role access

Sign in using an existing `users` account whose password has been set with the backend password utility. Successful authentication returns a JWT, and the application routes the account to the dashboard for its database role:

- `admin` → Admin dashboard
- `librarian` → Librarian dashboard
- `member` → Member dashboard

The login form does not allow users to select a role. Protected pages and APIs enforce the account role, and signing out clears the browser session.
