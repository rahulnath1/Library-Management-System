-- Create the library database if it does not already exist.
-- New tables in this database will use utf8mb4 with the specified default collation.
CREATE DATABASE IF NOT EXISTS library_management_system
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

-- Select the library database for subsequent SQL statements.
USE library_management_system;
