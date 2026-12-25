ALTER TABLE items ADD COLUMN demo_access ENUM('direct','email') NOT NULL DEFAULT 'direct';
ALTER TABLE items ADD COLUMN demo_accounts JSON NULL;

CREATE TABLE demo_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  item_id INT UNSIGNED NULL,
  project_title VARCHAR(150) NOT NULL,
  email VARCHAR(180) NOT NULL,
  status ENUM('pending','sent','failed') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY demo_requests_email (email, created_at),
  CONSTRAINT demo_requests_item FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
