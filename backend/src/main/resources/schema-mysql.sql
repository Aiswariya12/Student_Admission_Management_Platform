-- EduAdmit MySQL 8.0 InnoDB 3NF Schema (11 Normalized Tables - Table 5.1 & Fig. 5.6)
CREATE DATABASE IF NOT EXISTS eduadmit CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE eduadmit;

CREATE TABLE IF NOT EXISTS users (
  user_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(160) NOT NULL,
  role ENUM('APPLICANT', 'DOC_VERIFIER', 'ADMISSION_OFFICER', 'SUPER_ADMIN') NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  failed_attempts INT NOT NULL DEFAULT 0,
  locked_until DATETIME NULL,
  otp_code VARCHAR(12) NULL,
  otp_verified TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS applicant_profiles (
  profile_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL UNIQUE,
  full_name VARCHAR(160) NOT NULL,
  dob DATE NOT NULL,
  gender VARCHAR(32) DEFAULT 'Prefer not to say',
  phone VARCHAR(32) DEFAULT '',
  address VARCHAR(255) DEFAULT '',
  guardian_name VARCHAR(160) DEFAULT '',
  category ENUM('UNRESERVED', 'OBC', 'SC', 'ST', 'EWS') NOT NULL DEFAULT 'UNRESERVED',
  board_x_name VARCHAR(120) DEFAULT 'CBSE',
  board_x_pct DOUBLE NOT NULL DEFAULT 0,
  board_xii_name VARCHAR(120) DEFAULT 'CBSE',
  board_xii_pct DOUBLE NOT NULL DEFAULT 0,
  board_xii_core_pct DOUBLE NOT NULL DEFAULT 0,
  stream VARCHAR(40) DEFAULT 'PCM',
  entrance_exam VARCHAR(80) DEFAULT 'JEE Main 2027',
  entrance_roll_no VARCHAR(64) DEFAULT '',
  entrance_pct DOUBLE NOT NULL DEFAULT 0,
  all_india_rank INT NULL,
  dpdp_consent TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT fk_profile_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS academic_cycles (
  cycle_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  year_label VARCHAR(40) NOT NULL UNIQUE,
  open_date DATE NOT NULL,
  close_date DATE NOT NULL,
  merit_publish_date DATE NOT NULL,
  fee_cutoff_date DATE NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 0,
  weight_xii DOUBLE NOT NULL DEFAULT 0.40,
  weight_entrance DOUBLE NOT NULL DEFAULT 0.60
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS programs (
  program_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  title VARCHAR(180) NOT NULL,
  degree_level VARCHAR(64) NOT NULL,
  department VARCHAR(160) NOT NULL,
  duration_years INT NOT NULL,
  total_intake INT NOT NULL,
  min_cutoff_pct DOUBLE NOT NULL,
  annual_fee INT NOT NULL,
  prev_year_cutoff DOUBLE NOT NULL DEFAULT 75.0
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS program_quotas (
  quota_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  program_id BIGINT NOT NULL,
  cycle_id BIGINT NOT NULL,
  category ENUM('UNRESERVED', 'OBC', 'SC', 'ST', 'EWS') NOT NULL,
  allocated_seats INT NOT NULL,
  filled_seats INT NOT NULL DEFAULT 0,
  cutoff_score DOUBLE NOT NULL DEFAULT 0,
  version BIGINT NOT NULL DEFAULT 0,
  UNIQUE KEY uq_prog_cycle_cat (program_id, cycle_id, category),
  CONSTRAINT fk_quota_program FOREIGN KEY (program_id) REFERENCES programs(program_id) ON DELETE CASCADE,
  CONSTRAINT fk_quota_cycle FOREIGN KEY (cycle_id) REFERENCES academic_cycles(cycle_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS applications (
  app_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  application_no VARCHAR(40) NOT NULL UNIQUE,
  applicant_id BIGINT NOT NULL,
  cycle_id BIGINT NOT NULL,
  pref1_prog_id BIGINT NOT NULL,
  pref2_prog_id BIGINT NULL,
  pref3_prog_id BIGINT NULL,
  status ENUM('DRAFT','SUBMITTED','DOC_PENDING','QUERY_RAISED','VERIFIED','SEAT_ALLOTTED','WAITLISTED','ENROLLED','REJECTED') NOT NULL,
  composite_score DOUBLE NULL,
  merit_rank INT NULL,
  declaration_accepted TINYINT(1) NOT NULL DEFAULT 0,
  submitted_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_applicant_cycle (applicant_id, cycle_id),
  CONSTRAINT fk_app_applicant FOREIGN KEY (applicant_id) REFERENCES applicant_profiles(profile_id) ON DELETE CASCADE,
  CONSTRAINT fk_app_cycle FOREIGN KEY (cycle_id) REFERENCES academic_cycles(cycle_id) ON DELETE CASCADE,
  CONSTRAINT fk_app_pref1 FOREIGN KEY (pref1_prog_id) REFERENCES programs(program_id),
  CONSTRAINT fk_app_pref2 FOREIGN KEY (pref2_prog_id) REFERENCES programs(program_id),
  CONSTRAINT fk_app_pref3 FOREIGN KEY (pref3_prog_id) REFERENCES programs(program_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS documents (
  doc_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  app_id BIGINT NOT NULL,
  doc_type ENUM('CLASS_X_MARKSHEET','CLASS_XII_MARKSHEET','ENTRANCE_SCORECARD','PHOTO_SIGNATURE','GOVT_PHOTO_ID','CATEGORY_CERTIFICATE') NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size BIGINT NOT NULL,
  file_url VARCHAR(255) NOT NULL,
  sha256_hash CHAR(64) NOT NULL,
  verify_status ENUM('PENDING','VERIFIED','QUERY_RAISED') NOT NULL DEFAULT 'PENDING',
  verifier_remarks TEXT NULL,
  verified_by BIGINT NULL,
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  verified_at DATETIME NULL,
  UNIQUE KEY uq_app_doc_type (app_id, doc_type),
  CONSTRAINT fk_doc_app FOREIGN KEY (app_id) REFERENCES applications(app_id) ON DELETE CASCADE,
  CONSTRAINT fk_doc_verifier FOREIGN KEY (verified_by) REFERENCES users(user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS seat_allocations (
  alloc_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  app_id BIGINT NOT NULL,
  quota_id BIGINT NOT NULL,
  program_id BIGINT NOT NULL,
  round_no INT NOT NULL DEFAULT 1,
  status ENUM('OFFERED','CONFIRMED','WAITLISTED','EXPIRED','SUPERSEDED') NOT NULL,
  waitlist_no INT NULL,
  expires_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_alloc_app FOREIGN KEY (app_id) REFERENCES applications(app_id) ON DELETE CASCADE,
  CONSTRAINT fk_alloc_quota FOREIGN KEY (quota_id) REFERENCES program_quotas(quota_id) ON DELETE CASCADE,
  CONSTRAINT fk_alloc_program FOREIGN KEY (program_id) REFERENCES programs(program_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS fee_payments (
  pay_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  alloc_id BIGINT NULL,
  app_id BIGINT NOT NULL,
  fee_type ENUM('APPLICATION_FEE','ADMISSION_FEE') NOT NULL DEFAULT 'ADMISSION_FEE',
  payment_method VARCHAR(40) NULL DEFAULT 'Razorpay UPI / Card',
  gateway_order_id VARCHAR(100) NOT NULL UNIQUE,
  gateway_payment_id VARCHAR(100) NULL,
  amount INT NOT NULL,
  status ENUM('CREATED','VERIFIED','FAILED') NOT NULL DEFAULT 'CREATED',
  receipt_no VARCHAR(64) NULL UNIQUE,
  paid_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pay_alloc FOREIGN KEY (alloc_id) REFERENCES seat_allocations(alloc_id) ON DELETE CASCADE,
  CONSTRAINT fk_pay_app FOREIGN KEY (app_id) REFERENCES applications(app_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notifications (
  notif_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  channel ENUM('EMAIL','SMS','IN_APP') NOT NULL,
  subject VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'SENT',
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_logs (
  log_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  actor_id BIGINT NULL,
  actor_email VARCHAR(190) NOT NULL,
  actor_role VARCHAR(40) NOT NULL,
  entity_name VARCHAR(80) NOT NULL,
  entity_id VARCHAR(120) NOT NULL,
  action VARCHAR(80) NOT NULL,
  details TEXT NULL,
  http_status INT NOT NULL DEFAULT 200,
  ip_addr VARCHAR(64) NOT NULL DEFAULT '127.0.0.1',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS announcements (
  announcement_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  priority VARCHAR(24) NOT NULL DEFAULT 'IMPORTANT',
  pinned TINYINT(1) NOT NULL DEFAULT 0,
  active TINYINT(1) NOT NULL DEFAULT 1,
  deadline_date DATE NULL,
  created_by_email VARCHAR(190) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS support_tickets (
  ticket_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  ticket_no VARCHAR(32) NOT NULL UNIQUE,
  user_id BIGINT NOT NULL,
  category VARCHAR(48) NOT NULL DEFAULT 'GENERAL',
  subject VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL',
  status VARCHAR(24) NOT NULL DEFAULT 'OPEN',
  admin_reply TEXT NULL,
  resolved_by_email VARCHAR(190) NULL,
  resolved_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ticket_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;
