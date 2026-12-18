-- SPENDORA MySQL 8.0 Relational Schema
-- Designed to drop directly into a Python Django + MySQL deployment.

CREATE DATABASE IF NOT EXISTS spendora_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE spendora_db;

CREATE TABLE users (
  id CHAR(36) PRIMARY KEY,
  full_name VARCHAR(80) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user', 'owner') NOT NULL DEFAULT 'user',
  plan ENUM('Free', 'Pro', 'Household') NOT NULL DEFAULT 'Free',
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  monthly_alert_threshold TINYINT UNSIGNED NOT NULL DEFAULT 75,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE categories (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  name VARCHAR(50) NOT NULL,
  type ENUM('income', 'expense') NOT NULL,
  monthly_budget DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE KEY uq_user_category_type (user_id, name, type),
  CONSTRAINT fk_categories_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE transactions (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  category_name VARCHAR(60) NOT NULL,
  title VARCHAR(120) NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  type ENUM('income', 'expense') NOT NULL,
  payment_method ENUM('UPI (GPay / PhonePe)', 'Credit Card', 'Debit Card', 'Net Banking', 'Cash') NOT NULL,
  txn_date DATE NOT NULL,
  merchant VARCHAR(100) NULL,
  notes VARCHAR(400) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_txn_user_date (user_id, txn_date DESC),
  INDEX idx_txn_user_category (user_id, category_name),
  CONSTRAINT fk_transactions_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE feedback (
  id CHAR(36) PRIMARY KEY,
  author_name VARCHAR(80) NOT NULL,
  author_role VARCHAR(80) NULL,
  city VARCHAR(60) NULL,
  rating TINYINT UNSIGNED NOT NULL,
  message TEXT NOT NULL,
  published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_feedback_published_created (published, created_at DESC)
) ENGINE=InnoDB;
