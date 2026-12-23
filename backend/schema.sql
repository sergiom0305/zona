CREATE DATABASE IF NOT EXISTS zona_cash
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE zona_cash;

CREATE TABLE IF NOT EXISTS products (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL,
  price BIGINT UNSIGNED NOT NULL,
  description VARCHAR(500) NOT NULL,
  details JSON NOT NULL,
  image_path VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS requests (
  id CHAR(36) PRIMARY KEY,
  employee_cedula VARCHAR(20) NOT NULL,
  request_type ENUM('loan', 'market') NOT NULL,
  product_id CHAR(36) NULL,
  product_name VARCHAR(100) NULL,
  amount BIGINT UNSIGNED NOT NULL,
  installments TINYINT UNSIGNED NOT NULL,
  monthly_payment BIGINT UNSIGNED NOT NULL,
  total BIGINT UNSIGNED NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'Registrada',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_request_product
    FOREIGN KEY (product_id) REFERENCES products(id)
    ON DELETE SET NULL
);

CREATE INDEX idx_requests_employee
  ON requests(employee_cedula, created_at DESC);

CREATE TABLE IF NOT EXISTS profile_sessions (
  token_hash CHAR(64) PRIMARY KEY,
  employee_cedula VARCHAR(20) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_profile_sessions_expiry
  ON profile_sessions(expires_at);
