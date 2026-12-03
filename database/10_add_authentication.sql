-- Add the nullable password hash column to the existing users table only if missing.
USE library_management_system;

SET @password_hash_column_exists = (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'users'
      AND COLUMN_NAME = 'password_hash'
);

SET @password_hash_migration = IF(
    @password_hash_column_exists = 0,
    'ALTER TABLE users ADD COLUMN password_hash VARCHAR(255) NULL',
    'SELECT ''users.password_hash already exists; migration skipped'' AS migration_status'
);

PREPARE add_password_hash_column FROM @password_hash_migration;
EXECUTE add_password_hash_column;
DEALLOCATE PREPARE add_password_hash_column;

-- Verify the column definition after running the migration.
SHOW COLUMNS FROM users LIKE 'password_hash';
