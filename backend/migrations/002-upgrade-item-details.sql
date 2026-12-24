-- Jalankan hanya pada database lama yang belum memiliki kolom discount_price.
ALTER TABLE items
  ADD COLUMN discount_price INT UNSIGNED NULL,
  ADD COLUMN hide_price BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN order_mode ENUM('whatsapp','consultation','qris') NOT NULL DEFAULT 'whatsapp',
  ADD COLUMN order_whatsapp VARCHAR(15) NOT NULL DEFAULT '',
  ADD COLUMN order_message VARCHAR(500) NOT NULL DEFAULT '',
  ADD COLUMN qris_media_id INT UNSIGNED NULL,
  ADD COLUMN technologies JSON NULL,
  ADD COLUMN demo_url VARCHAR(500) NOT NULL DEFAULT '',
  ADD COLUMN demo_username VARCHAR(120) NOT NULL DEFAULT '',
  ADD COLUMN demo_password VARCHAR(120) NOT NULL DEFAULT '',
  ADD CONSTRAINT item_qris FOREIGN KEY (qris_media_id) REFERENCES media(id) ON DELETE RESTRICT;

UPDATE items SET order_mode = 'consultation' WHERE category = 'service';

CREATE TABLE item_gallery (
  item_id INT UNSIGNED NOT NULL,
  media_id INT UNSIGNED NOT NULL,
  position TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (item_id, position),
  UNIQUE KEY item_gallery_image (item_id, media_id),
  CONSTRAINT gallery_item FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
  CONSTRAINT gallery_image FOREIGN KEY (media_id) REFERENCES media(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
