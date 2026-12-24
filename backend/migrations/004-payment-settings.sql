CREATE TABLE payment_settings (
  id TINYINT UNSIGNED PRIMARY KEY,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  mode ENUM('sandbox') NOT NULL DEFAULT 'sandbox',
  api_key TEXT NOT NULL,
  webhook_token TEXT NOT NULL,
  base_url VARCHAR(500) NOT NULL DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
INSERT INTO payment_settings (id, api_key, webhook_token) VALUES (1, '', '');
