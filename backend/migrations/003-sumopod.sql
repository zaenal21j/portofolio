ALTER TABLE items MODIFY order_mode ENUM('whatsapp','consultation','qris','sumopod') NOT NULL DEFAULT 'whatsapp';
CREATE TABLE gateway_payments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  item_id INT UNSIGNED NOT NULL,
  request_key VARCHAR(64) NOT NULL UNIQUE,
  reference VARCHAR(64) NOT NULL UNIQUE,
  access_key CHAR(64) NOT NULL UNIQUE,
  amount INT UNSIGNED NOT NULL,
  provider_id VARCHAR(200) NULL UNIQUE,
  checkout_url VARCHAR(1500) NULL,
  status ENUM('creating','dispatching','pending','paid','failed','expired','review') NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY payment_item (item_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
