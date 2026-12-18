-- Migration: Real Student Import, Secure First-Login Setup & Duplicate Conflict Review
-- KLE Technological University — Dr. M. S. Sheshgiri Campus, Belagavi

USE kle_bus_booking;

-- 1. Extend users table for secure first-login password setup & account status
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS account_status ENUM('active', 'inactive', 'pending_setup') NOT NULL DEFAULT 'active',
    ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS password_reset_token_hash VARCHAR(64) DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS password_reset_expires DATETIME DEFAULT NULL;

-- 2. Extend student_profiles for nullable semester (never guess missing fields) & record review tracking
ALTER TABLE student_profiles
    MODIFY COLUMN semester INT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS record_status ENUM('verified', 'needs_review', 'duplicate_conflict') NOT NULL DEFAULT 'verified',
    ADD COLUMN IF NOT EXISTS review_notes VARCHAR(255) DEFAULT NULL;

-- 3. Student Import Audit Logs
CREATE TABLE IF NOT EXISTS student_import_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    imported_by INT DEFAULT NULL,
    source_name VARCHAR(255) NOT NULL,
    total_processed INT NOT NULL DEFAULT 0,
    inserted_count INT NOT NULL DEFAULT 0,
    duplicate_count INT NOT NULL DEFAULT 0,
    review_count INT NOT NULL DEFAULT 0,
    summary_json JSON DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sil_user FOREIGN KEY (imported_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Duplicate / Incomplete Student Import Reconciliation Queue
CREATE TABLE IF NOT EXISTS student_import_conflicts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    import_log_id INT NOT NULL,
    existing_student_id INT DEFAULT NULL,
    existing_user_id INT DEFAULT NULL,
    pdf_sl_no INT DEFAULT NULL,
    pdf_full_name VARCHAR(120) NOT NULL,
    pdf_srn VARCHAR(30) NOT NULL,
    pdf_email VARCHAR(120) NOT NULL,
    pdf_department VARCHAR(80) NOT NULL,
    pdf_gender ENUM('male', 'female', 'other') NOT NULL,
    proposed_stop_id INT DEFAULT NULL,
    conflict_reason VARCHAR(255) NOT NULL,
    resolution_status ENUM('pending', 'reconciled_with_pdf', 'kept_existing') NOT NULL DEFAULT 'pending',
    resolved_by INT DEFAULT NULL,
    resolved_at DATETIME DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sic_log FOREIGN KEY (import_log_id) REFERENCES student_import_logs(id) ON DELETE CASCADE,
    CONSTRAINT fk_sic_student FOREIGN KEY (existing_student_id) REFERENCES student_profiles(id) ON DELETE SET NULL,
    CONSTRAINT fk_sic_stop FOREIGN KEY (proposed_stop_id) REFERENCES stops(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
