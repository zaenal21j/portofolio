<?php
declare(strict_types=1);

const CATEGORIES = ['physical', 'digital', 'service'];
const STATUSES = ['draft', 'published'];

function image_ref(array $row): array
{
    return [
        'id' => (int) $row['id'],
        'url' => '/api/media/' . (int) $row['id'] . '/' . rawurlencode($row['file_key']),
        'alt' => $row['alt'],
        'alt_en' => $row['alt_en'],
        'mime' => $row['mime'],
    ];
}

function media_ref(mixed $id): ?array
{
    if (!$id) {
        return null;
    }
    $image = query('SELECT id, file_key, alt, alt_en, mime FROM media WHERE id = ?', [(int) $id])->fetch();
    return $image ? image_ref($image) : null;
}

function field_media(array $input, string $key = 'media_id', bool $png = false): ?int
{
    if (!isset($input[$key]) || $input[$key] === '') {
        return null;
    }
    $id = field_int($input, $key, 'Gambar', 1, PHP_INT_MAX);
    $mime = query('SELECT mime FROM media WHERE id = ? FOR UPDATE', [$id])->fetchColumn();
    if (!$mime || ($png && $mime !== 'image/png')) {
        invalid($png ? 'Foto profil harus berupa PNG yang tersedia di galeri.' : 'Gambar tidak tersedia di galeri.');
    }
    return $id;
}

function decorate_media_rows(array $rows): array
{
    $gallery = [];
    $itemIds = array_column(array_filter($rows, fn ($row) => isset($row['category'])), 'id');
    if ($itemIds) {
        $marks = implode(',', array_fill(0, count($itemIds), '?'));
        foreach (query("SELECT g.item_id, m.id, m.file_key, m.alt, m.alt_en, m.mime
            FROM item_gallery g JOIN media m ON m.id = g.media_id WHERE g.item_id IN ($marks) ORDER BY g.position", $itemIds)->fetchAll() as $image) {
            $gallery[(int) $image['item_id']][] = image_ref($image);
        }
    }
    $ids = array_values(array_unique(array_filter(array_merge(array_column($rows, 'media_id'), array_column($rows, 'qris_media_id')))));
    $images = [];
    if ($ids) {
        $placeholders = implode(',', array_fill(0, count($ids), '?'));
        foreach (query('SELECT id, file_key, alt, alt_en, mime FROM media WHERE id IN (' . $placeholders . ')', $ids)->fetchAll() as $image) {
            $images[(int) $image['id']] = image_ref($image);
        }
    }
    foreach ($rows as &$row) {
        $row['english'] = read_english($row);
        if (isset($row['category'])) $row['demo_accounts'] = json_decode($row['demo_accounts'] ?? '[]', true, 32, JSON_THROW_ON_ERROR);
        $row['id'] = (int) $row['id'];
        $row['media_id'] = $row['media_id'] ? (int) $row['media_id'] : null;
        $row['image'] = $images[$row['media_id']] ?? null;
        if (isset($row['category'])) {
            $row['gallery'] = $gallery[$row['id']] ?? [];
            $row['qris'] = $images[$row['qris_media_id']] ?? null;
            $row['hide_price'] = (bool) $row['hide_price'];
            $row['technologies'] = json_decode($row['technologies'] ?? '[]', true, 32, JSON_THROW_ON_ERROR);
        }
        foreach (['price', 'rating', 'discount_price'] as $key) {
            if (isset($row[$key])) {
                $row[$key] = (int) $row[$key];
            }
        }
    }
    return $rows;
}

function profile_data(): array
{
    $row = query('SELECT name, description, location, experience, availability, skills, history, socials, photo_id, english FROM profile WHERE id = 1')->fetch();
    foreach (['skills', 'history', 'socials'] as $key) {
        $row[$key] = json_decode($row[$key], false, 32, JSON_THROW_ON_ERROR);
    }
    $row['english'] = read_english($row);
    $row['photo_id'] = $row['photo_id'] ? (int) $row['photo_id'] : null;
    $row['photo'] = media_ref($row['photo_id']);
    return $row;
}

function settings_data(): array
{
    $row = query('SELECT brand, whatsapp, email, socials, seo_title, seo_description, animation, tone, slider_interval, logo_id, english FROM settings WHERE id = 1')->fetch();
    $row['socials'] = json_decode($row['socials'], false, 32, JSON_THROW_ON_ERROR);
    $row['english'] = read_english($row);
    $row['featured_title'] = $row['english']->featured_title_default ?? '';
    unset($row['english']->featured_title_default);
    $row['animation'] = (bool) $row['animation'];
    $row['slider_interval'] = (int) $row['slider_interval'];
    $row['logo_id'] = $row['logo_id'] ? (int) $row['logo_id'] : null;
    $row['logo'] = media_ref($row['logo_id']);
    return $row;
}

function public_items(): array
{
    $rows = decorate_media_rows(query("SELECT * FROM items WHERE status = 'published' ORDER BY FIELD(category, 'physical', 'digital', 'service'), id")->fetchAll());
    $rows = decorate_catalog_placement($rows);
    $deliveryIds = delivery_installed() ? query('SELECT item_id FROM digital_delivery_products')->fetchAll(PDO::FETCH_COLUMN) : [];
    $deliveryIds = array_map('intval', $deliveryIds);
    foreach ($rows as &$row) {
        $row['digital_delivery'] = in_array((int) $row['id'], $deliveryIds, true);
        if (($row['demo_access'] ?? 'direct') === 'email') {
            $row['demo_email_available'] = $row['demo_url'] !== '' && demo_accounts($row) !== []
                && demo_mail_ready();
            unset($row['demo_accounts'], $row['demo_username'], $row['demo_password'], $row['demo_url']);
        }
        if ($row['hide_price']) {
            $row['price'] = 0;
            $row['discount_price'] = null;
            $row['order_mode'] = 'consultation';
        }
        if ($row['order_mode'] !== 'qris') {
            unset($row['qris_media_id'], $row['qris']);
        }
    }
    return $rows;
}

function get_public_portfolio(): array
{
    return transaction(fn () => [
        'profile' => profile_data(),
        'settings' => settings_data(),
        'items' => public_items(),
        'featured' => array_map('intval', query(
            "SELECT f.item_id FROM featured f JOIN items i ON i.id = f.item_id WHERE f.active = 1 AND i.status = 'published' ORDER BY f.position",
        )->fetchAll(PDO::FETCH_COLUMN)),
        'testimonials' => decorate_media_rows(query("SELECT * FROM testimonials WHERE status = 'published' ORDER BY id DESC")->fetchAll()),
    ]);
}

function read_english(array $row): object
{
    return json_decode($row['english'] ?? '{}', false, 32, JSON_THROW_ON_ERROR);
}

function english_fields(array $input, string $table): ?string
{
    if (!array_key_exists('english', $input)) return null;
    $english = $input['english'];
    if (!is_array($english)) invalid('Format terjemahan tidak valid.');
    $limits = match ($table) {
        'profile' => ['name' => 120, 'description' => 4000, 'location' => 120, 'experience' => 120, 'availability' => 120],
        'settings' => ['featured_title' => 100, 'brand' => 80, 'seo_title' => 110, 'seo_description' => 250],
        'items' => ['title' => 150, 'description' => 2500, 'details' => 4000, 'order_message' => 500],
        'testimonials' => ['role' => 150, 'review' => 2500],
    };
    $result = [];
    foreach ($limits as $key => $limit) {
        $value = field_text($english, $key, 'Terjemahan Inggris', $limit);
        if ($value !== '') $result[$key] = $value;
    }
    if ($table === 'profile' || $table === 'items') {
        $key = $table === 'profile' ? 'skills' : 'technologies';
        $list = $english[$key] ?? [];
        $limit = $table === 'profile' ? 30 : 25;
        if (!is_array($list) || !array_is_list($list) || count($list) > $limit) {
            invalid('Format daftar terjemahan tidak valid.');
        }
        if ($list) $result[$key] = array_values(array_unique(array_map(
            fn ($value) => field_text(['value' => $value], 'value', 'Terjemahan Inggris', 80, true), $list,
        )));
    }
    if ($table === 'profile') {
        $history = $english['history'] ?? [];
        if (!is_array($history) || !array_is_list($history) || count($history) > 30) invalid('Format pengalaman Inggris tidak valid.');
        if ($history) $result['history'] = array_map(function ($entry) {
            if (!is_array($entry)) invalid('Format pengalaman Inggris tidak valid.');
            return [
                'title' => field_text($entry, 'title', 'Judul pengalaman Inggris', 120, true),
                'period' => field_text($entry, 'period', 'Periode pengalaman Inggris', 60, true),
            ];
        }, $history);
    }
    return json_encode((object) $result, JSON_THROW_ON_ERROR);
}

function save_profile(array $admin): array
{
    $input = payload();
    $skills = $input['skills'] ?? [];
    $history = $input['history'] ?? [];
    if (!is_array($skills) || !array_is_list($skills) || count($skills) > 30 ||
        !is_array($history) || !array_is_list($history) || count($history) > 30) {
        invalid('Maksimal 30 keahlian dan 30 pengalaman.');
    }
    $skills = array_values(array_unique(array_map(
        fn ($skill) => field_text(['skill' => $skill], 'skill', 'Keahlian', 80, true), $skills,
    )));
    $history = array_map(function ($entry) {
        if (!is_array($entry)) {
            invalid('Format pengalaman tidak valid.');
        }
        return [
            'title' => field_text($entry, 'title', 'Judul pengalaman', 120, true),
            'period' => field_text($entry, 'period', 'Periode pengalaman', 60, true),
        ];
    }, $history);
    $values = [
        field_text($input, 'name', 'Nama', 120, true), field_text($input, 'description', 'Deskripsi', 4000),
        field_text($input, 'location', 'Domisili', 120), field_text($input, 'experience', 'Durasi pengalaman', 120),
        field_text($input, 'availability', 'Status', 120), json_encode($skills, JSON_THROW_ON_ERROR),
        json_encode($history, JSON_THROW_ON_ERROR), field_socials($input),
    ];
    return transaction(function () use ($values, $admin, $input) {
        $values[] = field_media($input, 'photo_id', true);
        query('UPDATE profile SET name=?, description=?, location=?, experience=?, availability=?, skills=?, history=?, socials=?, photo_id=? WHERE id=1', $values);
        $english = english_fields($input, 'profile');
        if ($english !== null) query('UPDATE profile SET english=? WHERE id=1', [$english]);
        audit($admin, 'update', 'profile', $values[0]);
        return profile_data();
    });
}

function save_settings(array $admin): array
{
    $input = payload();
    $whatsapp = field_text($input, 'whatsapp', 'Nomor WhatsApp', 15);
    if ($whatsapp !== '' && !preg_match('/^[1-9][0-9]{7,14}$/D', $whatsapp)) {
        invalid('Nomor WhatsApp harus dalam format internasional tanpa tanda atau spasi.');
    }
    $values = [
        field_text($input, 'brand', 'Nama brand', 80, true), $whatsapp, field_email($input, 'email'), field_socials($input),
        field_text($input, 'seo_title', 'Judul SEO', 110), field_text($input, 'seo_description', 'Deskripsi SEO', 250),
        (int) field_bool($input, 'animation', 'Animasi'), field_choice($input, 'tone', 'Warna', ['royal', 'slate', 'sky']),
    ];
    return transaction(function () use ($values, $admin, $input) {
        $values[] = field_media($input, 'logo_id');
        query('UPDATE settings SET brand=?, whatsapp=?, email=?, socials=?, seo_title=?, seo_description=?, animation=?, tone=?, logo_id=? WHERE id=1', $values);
        $english = english_fields($input, 'settings');
        if ($english !== null || array_key_exists('featured_title', $input)) {
            $previous = read_english(query('SELECT english FROM settings WHERE id=1')->fetch());
            $translations = $english === null ? $previous : json_decode($english, false, 32, JSON_THROW_ON_ERROR);
            $translations->featured_title_default = array_key_exists('featured_title', $input)
                ? field_text($input, 'featured_title', 'Judul slider', 100)
                : ($previous->featured_title_default ?? '');
            query('UPDATE settings SET english=? WHERE id=1', [json_encode($translations, JSON_THROW_ON_ERROR)]);
        }
        audit($admin, 'update', 'settings', $values[0]);
        return settings_data();
    });
}

function page_result(string $table, string $filter, array $params, string $columns = '*'): array
{
    $page = max(1, (int) ($_GET['page'] ?? 1));
    $limit = min(50, max(1, (int) ($_GET['limit'] ?? 10)));
    $total = (int) query('SELECT COUNT(*) FROM ' . $table . $filter, $params)->fetchColumn();
    $pages = max(1, (int) ceil($total / $limit));
    $page = min($page, $pages);
    $offset = ($page - 1) * $limit;
    $rows = query('SELECT ' . $columns . ' FROM ' . $table . $filter . ' ORDER BY id DESC LIMIT ' . $limit . ' OFFSET ' . $offset,
        $params)->fetchAll();
    return ['rows' => $rows, 'total' => $total, 'page' => $page, 'pages' => $pages];
}

function catalog_placement_installed(): bool
{
    return (bool) query("SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'catalog_placement'")->fetchColumn();
}

function decorate_catalog_placement(array $rows): array
{
    $catalog = catalog_placement_installed()
        ? array_column(query('SELECT item_id, visible, position FROM catalog_placement')->fetchAll(), null, 'item_id')
        : [];
    foreach ($rows as &$row) {
        $entry = $catalog[$row['id']] ?? null;
        $row['show_in_catalog'] = (bool) ($entry['visible'] ?? true);
        $row['catalog_order'] = (int) ($entry['position'] ?? 0);
    }
    return $rows;
}

function admin_item_placement(array $rows): array
{
    $slides = query('SELECT item_id, active FROM featured ORDER BY position')->fetchAll();
    $slider = [];
    foreach ($slides as $index => $slide) {
        $slider[$slide['item_id']] = ['show_in_slider' => (bool) $slide['active'], 'slider_order' => $index + 1];
    }
    $rows = decorate_catalog_placement($rows);
    foreach ($rows as &$row) {
        $row += $slider[$row['id']] ?? ['show_in_slider' => false, 'slider_order' => 0];
    }
    return $rows;
}

function save_item_slide(int $id, bool $active, int $position): void
{
    $slides = query('SELECT item_id, active FROM featured ORDER BY position')->fetchAll();
    $previous = array_search($id, array_map('intval', array_column($slides, 'item_id')), true);
    if (!$active && $previous === false) return;
    if ($active && $previous !== false && (bool) $slides[$previous]['active']
        && ($position === 0 || $position === $previous + 1)) return;
    if ($previous !== false) array_splice($slides, $previous, 1);
    if ($active) {
        if (count($slides) >= 50) invalid('Slider dapat memuat maksimal 50 produk.');
        array_splice($slides, $position > 0 ? $position - 1 : ($previous === false ? count($slides) : $previous),
            0, [['item_id' => $id, 'active' => 1]]);
    }
    query('DELETE FROM featured');
    foreach ($slides as $index => $slide) {
        query('INSERT INTO featured (item_id, position, active) VALUES (?, ?, ?)',
            [$slide['item_id'], $index + 1, $slide['active']]);
    }
}

function list_content(string $type): array
{
    $conditions = [];
    $params = [];
    $search = field_text($_GET, 'q', 'Pencarian', 150);
    if ($search !== '') {
        $conditions[] = $type === 'items' ? '(title LIKE ? OR description LIKE ?)' : '(name LIKE ? OR role LIKE ?)';
        $params[] = $params[] = '%' . $search . '%';
    }
    if (!empty($_GET['status'])) {
        $conditions[] = 'status = ?';
        $params[] = field_choice($_GET, 'status', 'Status', STATUSES);
    }
    if ($type === 'items' && !empty($_GET['category'])) {
        $conditions[] = 'category = ?';
        $params[] = field_choice($_GET, 'category', 'Kategori', CATEGORIES);
    }
    $result = page_result($type, $conditions ? ' WHERE ' . implode(' AND ', $conditions) : '', $params);
    $result['rows'] = decorate_media_rows($result['rows']);
    if ($type === 'items') $result['rows'] = admin_item_placement($result['rows']);
    return $result;
}

function content_input(string $type, array $input): array
{
    $status = field_choice($input, 'status', 'Status', STATUSES);
    $image = field_media($input);
    if ($type === 'items') {
        $hidden = in_array($input['hide_price'] ?? false, [true, 'on'], true);
        $price = field_int($input, 'price', 'Harga', 0, 2000000000);
        $discount = ($input['discount_price'] ?? '') === '' ? null : field_int($input, 'discount_price', 'Harga diskon', 0, 2000000000);
        if ($discount !== null && $discount >= $price) {
            invalid('Harga diskon harus lebih rendah dari harga normal.');
        }
        $mode = field_choice($input + ['order_mode' => (($input['category'] ?? '') === 'service' ? 'consultation' : 'whatsapp')], 'order_mode', 'Cara pemesanan', ['whatsapp', 'consultation', 'qris', 'sumopod']);
        $number = field_text($input, 'order_whatsapp', 'Nomor WhatsApp', 15);
        if ($number !== '' && !preg_match('/^[1-9][0-9]{7,14}$/D', $number)) {
            invalid('Gunakan nomor WhatsApp dengan kode negara tanpa tanda +.');
        }
        $qris = field_media($input, 'qris_media_id');
        if (!$hidden && $mode === 'qris' && !$qris) {
            invalid('Pilih gambar QRIS untuk pembayaran.');
        }
        $techText = field_text($input, 'technologies', 'Teknologi', 1500);
        $technologies = array_values(array_unique(array_filter(array_map('trim', explode("\n", $techText)), fn ($name) => $name !== '')));
        if (count($technologies) > 25 || array_filter($technologies, fn ($name) => mb_strlen($name) > 80)) {
            invalid('Masukkan maksimal 25 teknologi, masing-masing hingga 80 karakter.');
        }
        $demoUrl = field_text($input, 'demo_url', 'Link demo', 500);
        if ($demoUrl !== '' && (!filter_var($demoUrl, FILTER_VALIDATE_URL) || strtolower(parse_url($demoUrl, PHP_URL_SCHEME) ?? '') !== 'https')) {
            invalid('Link demo harus menggunakan HTTPS.');
        }
        return [
            'title' => field_text($input, 'title', 'Nama produk', 150, true),
            'category' => field_choice($input, 'category', 'Kategori', CATEGORIES),
            'description' => field_text($input, 'description', 'Deskripsi', 2500, true),
            'details' => field_text($input, 'details', 'Detail', 4000),
            'price' => $price, 'discount_price' => $discount, 'hide_price' => (int) $hidden,
            'order_mode' => $mode, 'order_whatsapp' => $number,
            'order_message' => field_text($input, 'order_message', 'Pesan WhatsApp', 500),
            'qris_media_id' => $qris, 'technologies' => json_encode($technologies, JSON_THROW_ON_ERROR),
            'demo_url' => $demoUrl,
            'demo_username' => $demoUrl !== '' ? field_text($input, 'demo_username', 'Username demo', 120) : '',
            'demo_password' => $demoUrl !== '' ? field_text($input, 'demo_password', 'Password demo', 120) : '',
            'status' => $status, 'media_id' => $image,
        ];
    }
    if ($status === 'published' && !in_array($input['verified'] ?? null, [true, 'on'], true)) {
        invalid('Konfirmasi bahwa testimoni berasal dari klien nyata dan telah diverifikasi.');
    }
    return [
        'name' => field_text($input, 'name', 'Nama', 120, true),
        'role' => field_text($input, 'role', 'Peran', 150),
        'rating' => field_int($input, 'rating', 'Rating', 1, 5),
        'review' => field_text($input, 'review', 'Ulasan', 2500, true),
        'status' => $status, 'media_id' => $image,
    ];
}

function content_row(string $type, int $id, bool $lock = false): array
{
    $row = query('SELECT * FROM ' . $type . ' WHERE id = ?' . ($lock ? ' FOR UPDATE' : ''), [$id])->fetch();
    if (!$row) {
        fail(404, 'NOT_FOUND', 'Data tidak ditemukan.');
    }
    return $row;
}

function save_content(array $admin, string $type, ?int $id): array
{
    $input = payload();
    if ($type === 'items' && array_key_exists('show_in_catalog', $input) && !catalog_placement_installed()) {
        try {
            db()->exec(<<<'SQL'
CREATE TABLE IF NOT EXISTS catalog_placement (
  item_id INT UNSIGNED PRIMARY KEY,
  visible BOOLEAN NOT NULL DEFAULT TRUE,
  position INT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT catalog_placement_item FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
SQL);
        } catch (PDOException $error) {
            if (in_array($error->errorInfo[1] ?? null, [1044, 1142], true)) {
                fail(403, 'CATALOG_PERMISSION', 'User MySQL memerlukan izin CREATE. Impor 009-catalog-placement.sql lewat phpMyAdmin.');
            }
            throw $error;
        }
    }
    return transaction(function () use ($type, $id, $input, $admin) {
        $slider = $type === 'items' && array_key_exists('show_in_slider', $input)
            ? field_bool($input, 'show_in_slider', 'Tampil di slider') : null;
        if ($slider !== null) query('SELECT id FROM settings WHERE id = 1 FOR UPDATE')->fetchColumn();
        $values = content_input($type, $input);
        if ($type === 'items' && array_key_exists('demo_access', $input)) {
            $values['demo_access'] = field_choice($input, 'demo_access', 'Akses demo', ['direct', 'email']);
            $accounts = $input['demo_accounts'] ?? [];
            if (!is_array($accounts) || !array_is_list($accounts) || count($accounts) > 10) invalid('Maksimal 10 akun tambahan.');
            $clean = [];
            foreach ($accounts as $account) {
                if (!is_array($account)) invalid('Format akun demo tidak valid.');
                $clean[] = [
                    'label' => field_text($account, 'label', 'Peran akun demo', 100),
                    'username' => field_text($account, 'username', 'Username demo', 120, true),
                    'password' => field_text($account, 'password', 'Password demo', 120, true),
                ];
            }
            if ($values['demo_access'] === 'email' && ($values['demo_url'] === '' ||
                (!$clean && ($values['demo_username'] === '' || $values['demo_password'] === '')))) {
                invalid('Akses via email membutuhkan link demo dan minimal satu akun lengkap.');
            }
            $values['demo_accounts'] = json_encode($values['demo_url'] ? $clean : [], JSON_THROW_ON_ERROR);
        }
        $english = english_fields($input, $type);
        if ($english !== null) $values['english'] = $english;
        $keys = array_keys($values);
        $params = array_values($values);
        $action = 'update';
        if ($id === null) {
            $marks = implode(',', array_fill(0, count($params), '?'));
            query('INSERT INTO ' . $type . ' (' . implode(',', $keys) . ') VALUES (' . $marks . ')', $params);
            $id = (int) db()->lastInsertId();
            $action = 'create';
        } else {
            content_row($type, $id, true);
            $params[] = $id;
            query('UPDATE ' . $type . ' SET ' . implode('=?,', $keys) . '=? WHERE id=?', $params);
        }
        if ($type === 'items' && array_key_exists('gallery_ids', $input)) {
            $gallery = $input['gallery_ids'];
            if (!is_array($gallery) || !array_is_list($gallery) || count($gallery) > 8) {
                invalid('Galeri dapat memuat maksimal delapan gambar.');
            }
            $ids = [];
            foreach ($gallery as $mediaId) {
                $ids[] = field_media(['media_id' => field_int(['id' => $mediaId], 'id', 'Gambar galeri', 1, PHP_INT_MAX)]);
            }
            query('DELETE FROM item_gallery WHERE item_id=?', [$id]);
            foreach (array_values(array_unique($ids)) as $position => $mediaId) {
                query('INSERT INTO item_gallery (item_id, media_id, position) VALUES (?, ?, ?)', [$id, $mediaId, $position]);
            }
        }
        if ($slider !== null) {
            save_item_slide($id, $slider, field_int($input, 'slider_order', 'Urutan slider', 0, 50));
        }
        if ($type === 'items' && array_key_exists('show_in_catalog', $input)) {
            $visible = field_bool($input, 'show_in_catalog', 'Tampil di katalog');
            $position = field_int($input, 'catalog_order', 'Urutan katalog', 0, 99999);
            query('INSERT INTO catalog_placement (item_id, visible, position) VALUES (?, ?, ?)
                ON DUPLICATE KEY UPDATE visible=VALUES(visible), position=VALUES(position)', [$id, (int) $visible, $position]);
        }
        audit($admin, $action, $type, $values['title'] ?? $values['name']);
        $rows = decorate_media_rows([content_row($type, $id)]);
        return $type === 'items' ? admin_item_placement($rows)[0] : $rows[0];
    });
}

function duplicate_item(array $admin, int $sourceId): array
{
    return transaction(function () use ($admin, $sourceId) {
        $source = content_row('items', $sourceId, true);
        $suffix = ' (Salinan)';
        $title = mb_substr($source['title'], 0, 150 - mb_strlen($suffix)) . $suffix;
        $english = read_english($source);
        if (!empty($english->title)) {
            $english->title = mb_substr($english->title, 0, 143) . ' (Copy)';
        }
        query("INSERT INTO items (
            title, english, category, description, details, price, discount_price, hide_price,
            order_mode, order_whatsapp, order_message, qris_media_id, technologies, demo_url,
            demo_username, demo_password, demo_access, demo_accounts, status, media_id
        ) SELECT ?, ?, category, description, details, price, discount_price, hide_price,
            order_mode, order_whatsapp, order_message, qris_media_id, technologies, demo_url,
            demo_username, demo_password, demo_access, demo_accounts, 'draft', media_id
          FROM items WHERE id = ?", [$title, json_encode($english, JSON_THROW_ON_ERROR), $sourceId]);
        $id = (int) db()->lastInsertId();
        query('INSERT INTO item_gallery (item_id, media_id, position)
            SELECT ?, media_id, position FROM item_gallery WHERE item_id = ?', [$id, $sourceId]);
        audit($admin, 'create', 'items', $title);
        return admin_item_placement(decorate_media_rows([content_row('items', $id)]))[0];
    });
}

function delete_content(array $admin, string $type, int $id): array
{
    transaction(function () use ($type, $id, $admin) {
        if ($type === 'items') {
            query('SELECT id FROM settings WHERE id = 1 FOR UPDATE')->fetchColumn();
        }
        $row = content_row($type, $id, true);
        query('DELETE FROM ' . $type . ' WHERE id = ?', [$id]);
        audit($admin, 'delete', $type, $row['title'] ?? $row['name']);
    });
    return ['deleted' => true];
}

function get_featured(): array
{
    $rows = query('SELECT item_id, active FROM featured ORDER BY position')->fetchAll();
    return [
        'slides' => array_map(fn ($row) => ['item_id' => (int) $row['item_id'], 'active' => (bool) $row['active']], $rows),
        'interval' => (int) query('SELECT slider_interval FROM settings WHERE id = 1')->fetchColumn(),
        'items' => query('SELECT id, title, category, status FROM items ORDER BY title')->fetchAll(),
    ];
}

function save_featured(array $admin): array
{
    $input = payload();
    $interval = field_int($input, 'interval', 'Interval', 2500, 20000);
    $slides = $input['slides'] ?? null;
    if (!is_array($slides) || !array_is_list($slides) || count($slides) > 50) {
        invalid('Slider dapat memuat maksimal 50 produk.');
    }
    return transaction(function () use ($admin, $interval, $slides) {
        query('SELECT id FROM settings WHERE id = 1 FOR UPDATE')->fetchColumn();
        $seen = [];
        $entries = [];
        foreach ($slides as $position => $slide) {
            if (!is_array($slide)) {
                invalid('Data slide tidak valid.');
            }
            $id = field_int($slide, 'item_id', 'ID produk', 1, PHP_INT_MAX);
            if (isset($seen[$id]) || !query('SELECT id FROM items WHERE id = ? FOR UPDATE', [$id])->fetchColumn()) {
                invalid('Slider berisi produk ganda atau tidak tersedia.');
            }
            $seen[$id] = true;
            $entries[] = [$id, $position + 1, (int) field_bool($slide, 'active', 'Status slide')];
        }
        query('DELETE FROM featured');
        foreach ($entries as $entry) {
            query('INSERT INTO featured (item_id, position, active) VALUES (?, ?, ?)', $entry);
        }
        query('UPDATE settings SET slider_interval=? WHERE id=1', [$interval]);
        audit($admin, 'reorder', 'featured', count($entries) . ' slide');
        return get_featured();
    });
}

function get_dashboard(): array
{
    $counts = ['items' => 0, 'categories' => 0, 'physical' => 0, 'digital' => 0, 'service' => 0];
    foreach (query('SELECT category, COUNT(*) AS amount FROM items GROUP BY category')->fetchAll() as $row) {
        $counts[$row['category']] = (int) $row['amount'];
        $counts['items'] += (int) $row['amount'];
        $counts['categories']++;
    }
    $counts['testimonials'] = (int) query('SELECT COUNT(*) FROM testimonials')->fetchColumn();
    $counts['media'] = (int) query('SELECT COUNT(*) FROM media')->fetchColumn();
    $start = new DateTimeImmutable('first day of this month 00:00:00', new DateTimeZone('UTC'));
    $start = $start->modify('-5 months');
    $rows = query("SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS amount FROM items WHERE created_at >= ? GROUP BY month",
        [$start->format('Y-m-d H:i:s')])->fetchAll(PDO::FETCH_KEY_PAIR);
    $activity = [];
    for ($i = 0; $i < 6; $i++) {
        $month = $start->modify('+' . $i . ' months')->format('Y-m');
        $activity[] = ['month' => $month, 'count' => (int) ($rows[$month] ?? 0)];
    }
    return [
        'counts' => $counts, 'activity' => $activity,
        'items' => decorate_media_rows(query('SELECT * FROM items ORDER BY id DESC LIMIT 5')->fetchAll()),
        'testimonials' => decorate_media_rows(query('SELECT * FROM testimonials ORDER BY id DESC LIMIT 4')->fetchAll()),
    ];
}

function get_audit(): array
{
    $search = field_text($_GET, 'q', 'Pencarian', 150);
    return page_result('audit_log', $search === '' ? '' : ' WHERE (actor LIKE ? OR label LIKE ? OR entity LIKE ?)',
        $search === '' ? [] : array_fill(0, 3, '%' . $search . '%'), 'id, actor, action, entity, label, created_at');
}
