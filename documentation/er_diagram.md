# Entity-Relationship Diagram

The diagram represents the nine tables in `database/02_create_tables.sql`. `users.password_hash` is included because it is added to `users` by `database/10_add_authentication.sql`; the migration adds a column, not a table.

In the diagram, `||` means exactly one, `o|` means zero or one, and `o{` means zero or many. Mermaid uses concise type labels here: every `int` ID shown is `INT UNSIGNED`, and `smallint_unsigned` denotes `SMALLINT UNSIGNED` in MySQL. See [relational_schema.md](relational_schema.md) for exact lengths, nullability, defaults, and constraints.

```mermaid
erDiagram
    CATEGORIES o|--o{ BOOKS : classifies
    BOOKS ||--o{ BOOK_AUTHORS : has
    AUTHORS ||--o{ BOOK_AUTHORS : writes
    BOOKS ||--o{ BOOK_COPIES : has_copies
    BOOK_COPIES ||--o{ LOANS : loan_history
    USERS ||--o{ LOANS : borrower_member_id
    USERS ||--o{ LOANS : issuer_issued_by
    USERS ||--o{ RESERVATIONS : places
    BOOKS ||--o{ RESERVATIONS : requested
    LOANS ||--o| FINES : may_generate

    USERS {
        int user_id PK
        varchar full_name
        varchar email UK
        varchar phone
        enum role
        enum member_type
        boolean is_active
        datetime created_at
        varchar password_hash
    }

    CATEGORIES {
        int category_id PK
        varchar category_name UK
        varchar description
    }

    AUTHORS {
        int author_id PK
        varchar author_name
    }

    BOOKS {
        int book_id PK
        varchar isbn UK
        varchar title
        smallint_unsigned publication_year
        int category_id FK
    }

    BOOK_AUTHORS {
        int book_id PK, FK
        int author_id PK, FK
    }

    BOOK_COPIES {
        int copy_id PK
        int book_id FK
        varchar accession_number UK
        enum status
    }

    LOANS {
        int loan_id PK
        int copy_id FK
        int member_id FK
        int issued_by FK
        date issue_date
        date due_date
        date return_date
    }

    RESERVATIONS {
        int reservation_id PK
        int member_id FK
        int book_id FK
        datetime reservation_date
        enum status
    }

    FINES {
        int fine_id PK
        int loan_id FK, UK
        decimal amount
        decimal paid_amount
        date fine_date
    }
```

## Relationship explanation

- A category can be associated with many books. A book may have no category or one category because `books.category_id` is nullable.
- Books and authors have a many-to-many relationship through `book_authors`. Its composite primary key is `(book_id, author_id)`, and both columns are foreign keys.
- A book can have many physical copies; each copy references one book. A copy can have multiple loan records over time, and each loan references one copy.
- Each loan references one user through `member_id` and one user through `issued_by`. Both columns reference `users.user_id`; the foreign keys do not themselves enforce the users' roles.
- Each reservation references one user and one book; users and books can each have many reservation records.
- A loan can have zero or one fine. `fines.loan_id` is a unique foreign key to `loans.loan_id`.

There is no relationship between `reservations` and `loans`: neither table has a foreign key linking a reservation to a particular loan.
