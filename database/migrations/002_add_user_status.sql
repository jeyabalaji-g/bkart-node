-- Add the status column once. Existing users receive 'active' automatically.
SET @has_user_status = (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'status'
);
SET @user_status_ddl = IF(
    @has_user_status = 0,
    'ALTER TABLE users ADD COLUMN status VARCHAR(16) NOT NULL DEFAULT ''active''',
    'SELECT 1'
);
PREPARE user_status_stmt FROM @user_status_ddl;
EXECUTE user_status_stmt;
DEALLOCATE PREPARE user_status_stmt;

-- Rollback (manual): ALTER TABLE users DROP COLUMN status;
