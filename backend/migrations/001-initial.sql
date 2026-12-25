SET NAMES utf8mb4;

CREATE TABLE admins (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(60) NOT NULL UNIQUE,
  email VARCHAR(180) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  session_version INT UNSIGNED NOT NULL DEFAULT 1,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE media (
  alt_en VARCHAR(200) NOT NULL DEFAULT '',
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  file_key VARCHAR(70) NOT NULL UNIQUE,
  name VARCHAR(180) NOT NULL,
  alt VARCHAR(200) NOT NULL,
  mime VARCHAR(32) NOT NULL,
  size INT UNSIGNED NOT NULL,
  width SMALLINT UNSIGNED NOT NULL,
  height SMALLINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE profile (
  english JSON NULL,
  id TINYINT UNSIGNED PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  location VARCHAR(120) NOT NULL DEFAULT '',
  experience VARCHAR(120) NOT NULL DEFAULT '',
  availability VARCHAR(120) NOT NULL DEFAULT '',
  skills JSON NOT NULL,
  history JSON NOT NULL,
  socials JSON NOT NULL,
  photo_id INT UNSIGNED NULL,
  CONSTRAINT profile_photo FOREIGN KEY (photo_id) REFERENCES media(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE settings (
  english JSON NULL,
  id TINYINT UNSIGNED PRIMARY KEY,
  brand VARCHAR(80) NOT NULL,
  whatsapp VARCHAR(15) NOT NULL DEFAULT '',
  email VARCHAR(180) NOT NULL DEFAULT '',
  socials JSON NOT NULL,
  seo_title VARCHAR(110) NOT NULL DEFAULT '',
  seo_description VARCHAR(250) NOT NULL DEFAULT '',
  animation BOOLEAN NOT NULL DEFAULT TRUE,
  tone ENUM('royal','slate','sky') NOT NULL DEFAULT 'royal',
  slider_interval INT UNSIGNED NOT NULL DEFAULT 6500,
  logo_id INT UNSIGNED NULL,
  CONSTRAINT settings_logo FOREIGN KEY (logo_id) REFERENCES media(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE items (
  english JSON NULL,
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  category ENUM('physical','digital','service') NOT NULL,
  description TEXT NOT NULL,
  details TEXT NOT NULL,
  price INT UNSIGNED NOT NULL,
  discount_price INT UNSIGNED NULL,
  hide_price BOOLEAN NOT NULL DEFAULT FALSE,
  order_mode ENUM('whatsapp','consultation','qris','sumopod') NOT NULL DEFAULT 'whatsapp',
  order_whatsapp VARCHAR(15) NOT NULL DEFAULT '',
  order_message VARCHAR(500) NOT NULL DEFAULT '',
  qris_media_id INT UNSIGNED NULL,
  technologies JSON NULL,
  demo_url VARCHAR(500) NOT NULL DEFAULT '',
  demo_username VARCHAR(120) NOT NULL DEFAULT '',
  demo_password VARCHAR(120) NOT NULL DEFAULT '',
  demo_access ENUM('direct','email') NOT NULL DEFAULT 'direct',
  demo_accounts JSON NULL,
  status ENUM('draft','published') NOT NULL,
  media_id INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY items_public (status, category, id),
  CONSTRAINT item_qris FOREIGN KEY (qris_media_id) REFERENCES media(id) ON DELETE RESTRICT,
  CONSTRAINT item_image FOREIGN KEY (media_id) REFERENCES media(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE item_gallery (
  item_id INT UNSIGNED NOT NULL,
  media_id INT UNSIGNED NOT NULL,
  position TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (item_id, position),
  UNIQUE KEY item_gallery_image (item_id, media_id),
  CONSTRAINT gallery_item FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
  CONSTRAINT gallery_image FOREIGN KEY (media_id) REFERENCES media(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE featured (
  item_id INT UNSIGNED PRIMARY KEY,
  position INT UNSIGNED NOT NULL UNIQUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT featured_item FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE testimonials (
  english JSON NULL,
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  role VARCHAR(150) NOT NULL DEFAULT '',
  rating TINYINT UNSIGNED NOT NULL,
  review TEXT NOT NULL,
  status ENUM('draft','published') NOT NULL,
  media_id INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY testimonials_public (status, id),
  CONSTRAINT testimonial_rating CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT testimonial_avatar FOREIGN KEY (media_id) REFERENCES media(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audit_log (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  admin_id INT UNSIGNED NULL,
  actor VARCHAR(60) NOT NULL,
  action VARCHAR(24) NOT NULL,
  entity VARCHAR(24) NOT NULL,
  label VARCHAR(200) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT audit_actor FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE login_limits (
  bucket CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  attempts SMALLINT UNSIGNED NOT NULL,
  window_end BIGINT UNSIGNED NOT NULL,
  KEY login_limit_cleanup (window_end)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO profile (id, name, description, skills, history, socials)
VALUES (1, 'Profil Portofolio', '', JSON_ARRAY(), JSON_ARRAY(), JSON_OBJECT());

INSERT INTO settings (id, brand, socials) VALUES (1, 'Portofolio Profesional', JSON_OBJECT());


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

CREATE TABLE payment_settings (
  id TINYINT UNSIGNED PRIMARY KEY,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  mode ENUM('sandbox') NOT NULL DEFAULT 'sandbox',
  api_key TEXT NOT NULL,
  webhook_token TEXT NOT NULL,
  base_url VARCHAR(500) NOT NULL DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
INSERT INTO payment_settings (id, api_key, webhook_token) VALUES (1, '', '');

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
