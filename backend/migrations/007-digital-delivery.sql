CREATE TABLE IF NOT EXISTS digital_delivery_products (
  item_id INT UNSIGNED PRIMARY KEY,
  product_url VARCHAR(1500) NOT NULL,
  message TEXT NOT NULL,
  FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS digital_deliveries (
  payment_id BIGINT UNSIGNED PRIMARY KEY,
  mode ENUM('manual','sumopod') NOT NULL,
  email VARCHAR(180) NOT NULL,
  title VARCHAR(150) NOT NULL,
  product_url VARCHAR(1500) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('pending','sending','sent','failed') NOT NULL DEFAULT 'pending',
  FOREIGN KEY (payment_id) REFERENCES gateway_payments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
