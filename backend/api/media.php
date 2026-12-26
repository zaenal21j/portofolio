<?php
declare(strict_types=1);

const MEDIA_TYPES = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'];
const MAX_MEDIA_SIZE = 5242880;

function media_usage(int $id): int
{
    return (int) query(
        'SELECT (SELECT COUNT(*) FROM items WHERE media_id=?) +
                (SELECT COUNT(*) FROM testimonials WHERE media_id=?) +
                (SELECT COUNT(*) FROM profile WHERE photo_id=?) +
                (SELECT COUNT(*) FROM settings WHERE logo_id=?) +
                (SELECT COUNT(*) FROM item_gallery WHERE media_id=?) +
                (SELECT COUNT(*) FROM items WHERE qris_media_id=?)', [$id, $id, $id, $id, $id, $id],
    )->fetchColumn();
}

function media_data(array $row): array
{
    return image_ref($row) + [
        'name' => $row['name'], 'size' => (int) $row['size'], 'width' => (int) $row['width'],
        'height' => (int) $row['height'], 'usage' => media_usage((int) $row['id']), 'created_at' => $row['created_at'],
    ];
}

function get_media(): array
{
    $search = field_text($_GET, 'q', 'Pencarian', 150);
    $where = [];
    $args = [];
    if ($search !== '') {
        $where[] = '(name LIKE ? OR alt LIKE ?)';
        $args = array_fill(0, 2, '%' . $search . '%');
    }
    if (!empty($_GET['mime'])) {
        $where[] = 'mime = ?';
        $args[] = field_choice($_GET, 'mime', 'Format gambar', array_keys(MEDIA_TYPES));
    }
    $result = page_result('media', $where ? ' WHERE ' . implode(' AND ', $where) : '', $args);
    $result['rows'] = array_map('media_data', $result['rows']);
    return $result;
}

function store_upload(array $file): array
{
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'] ?? '')) {
        invalid('Pilih gambar PNG, JPEG, atau WebP hingga 5 MB.');
    }
    if (!is_string($file['name'] ?? null) || !mb_check_encoding($file['name'], 'UTF-8')) {
        invalid('Nama file tidak valid.');
    }
    $temp = $file['tmp_name'];
    $size = filesize($temp);
    if ($size === false || $size < 1 || $size > MAX_MEDIA_SIZE) {
        invalid('Ukuran gambar maksimal 5 MB.');
    }
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($temp);
    $dimensions = getimagesize($temp);
    $extension = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    $validExt = $mime === 'image/jpeg' ? ['jpg', 'jpeg'] : [MEDIA_TYPES[$mime] ?? ''];
    if (!isset(MEDIA_TYPES[$mime]) || !in_array($extension, $validExt, true) || !$dimensions ||
        ($dimensions['mime'] ?? '') !== $mime || $dimensions[0] < 32 || $dimensions[1] < 32 ||
        $dimensions[0] > 4096 || $dimensions[1] > 4096 || $dimensions[0] * $dimensions[1] > 12000000) {
        invalid('Format, ekstensi, atau dimensi gambar tidak valid (32–4096 piksel, maksimal 12 MP).');
    }
    $bytes = file_get_contents($temp);
    $resource = $bytes === false ? false : @imagecreatefromstring($bytes);
    if (!$resource) {
        invalid('Gambar tidak dapat dibaca.');
    }
    // Limit large images while retaining PNG transparency and profile compatibility.
    if (max($dimensions[0], $dimensions[1]) > 1920) {
        $ratio = 1920 / max($dimensions[0], $dimensions[1]);
        $width = max(32, (int) round($dimensions[0] * $ratio));
        $height = max(32, (int) round($dimensions[1] * $ratio));
        $scaled = imagescale($resource, $width, $height, IMG_BICUBIC_FIXED);
        if (!$scaled) invalid('Gambar gagal diperkecil.');
        $resource = $scaled;
        $dimensions[0] = $width;
        $dimensions[1] = $height;
    }
    $key = bin2hex(random_bytes(24)) . '.' . MEDIA_TYPES[$mime];
    $path = storage_dir() . DIRECTORY_SEPARATOR . $key;
    if ($mime === 'image/png' || $mime === 'image/webp') {
        imagealphablending($resource, false);
        imagesavealpha($resource, true);
    }
    $encoded = match ($mime) {
        'image/png' => imagepng($resource, $path, 9),
        'image/jpeg' => imagejpeg($resource, $path, 82),
        'image/webp' => imagewebp($resource, $path, 80),
    };
    if (!$encoded || !is_file($path)) {
        if (is_file($path)) {
            unlink($path);
        }
        fail(500, 'UPLOAD', 'Gambar tidak berhasil disimpan.');
    }
    chmod($path, 0600);
    $size = filesize($path);
    if (!$size || $size > MAX_MEDIA_SIZE) {
        unlink($path);
        invalid('Ukuran gambar setelah diproses melebihi 5 MB.');
    }
    return [
        'file_key' => $key, 'name' => mb_substr(basename($file['name']), 0, 180), 'mime' => $mime,
        'size' => $size, 'width' => $dimensions[0], 'height' => $dimensions[1],
    ];
}

function save_media(array $admin, ?int $id): array
{
    $alt = field_text($_POST, 'alt', 'Teks alternatif', 200, true);
    $altEn = array_key_exists('alt_en', $_POST) ? field_text($_POST, 'alt_en', 'Teks alternatif Inggris', 200) : null;
    $file = $_FILES['file'] ?? null;
    $upload = $file && ($file['error'] ?? null) !== UPLOAD_ERR_NO_FILE ? store_upload($file) : null;
    if ($id === null && !$upload) {
        invalid('Pilih gambar untuk diunggah.');
    }
    $oldKey = null;
    try {
        $result = transaction(function () use ($admin, $id, $alt, $altEn, $upload, &$oldKey) {
            $action = 'update';
            if ($id === null) {
                query('INSERT INTO media (file_key, name, mime, size, width, height, alt) VALUES (?, ?, ?, ?, ?, ?, ?)',
                    [...array_values($upload), $alt]);
                $id = (int) db()->lastInsertId();
                $action = 'create';
            } else {
                $original = content_row('media', $id, true);
                if ($upload) {
                    if ($upload['mime'] !== 'image/png' && query('SELECT 1 FROM profile WHERE photo_id = ? FOR UPDATE', [$id])->fetchColumn()) {
                        invalid('Gambar digunakan sebagai foto profil. Unggah pengganti dalam format PNG.');
                    }
                    $oldKey = $original['file_key'];
                    query('UPDATE media SET file_key=?, name=?, mime=?, size=?, width=?, height=?, alt=? WHERE id=?',
                        [...array_values($upload), $alt, $id]);
                    $action = 'replace';
                } else {
                    query('UPDATE media SET alt=? WHERE id=?', [$alt, $id]);
                }
            }
            if ($altEn !== null) query('UPDATE media SET alt_en=? WHERE id=?', [$altEn, $id]);
            $row = content_row('media', $id);
            audit($admin, $action, 'media', $row['name']);
            return media_data($row);
        });
    } catch (Throwable $error) {
        if ($upload) {
            remove_media_file($upload['file_key']);
        }
        throw $error;
    }
    if ($oldKey) {
        remove_media_file($oldKey);
    }
    return $result;
}

function remove_media_file(string $key): void
{
    $path = media_path($key);
    if ($path) {
        foreach ([480, 960] as $edge) {
            $preview = $path . '.preview-v1-' . $edge . '.webp';
            if (is_file($preview)) @unlink($preview);
        }
    }
    if ($path && is_file($path) && !@unlink($path)) {
        error_log('Portfolio media file cleanup failed for ' . $key);
    }
}

function delete_media(array $admin, int $id): array
{
    $key = transaction(function () use ($admin, $id) {
        $row = content_row('media', $id, true);
        if (media_usage($id)) {
            fail(409, 'IN_USE', 'Gambar sedang digunakan. Lepaskan dari konten sebelum menghapus.');
        }
        query('DELETE FROM media WHERE id=?', [$id]);
        audit($admin, 'delete', 'media', $row['name']);
        return $row['file_key'];
    });
    remove_media_file($key);
    return ['deleted' => true];
}

function media_path(string $key): ?string
{
    if (!preg_match('/^[0-9a-f]{48}\.(png|jpg|webp)$/D', $key)) {
        return null;
    }
    return storage_dir() . DIRECTORY_SEPARATOR . $key;
}

function media_preview_path(string $original, int $edge): string
{
    $preview = $original . '.preview-v1-' . $edge . '.webp';
    if (is_file($preview)) return $preview;
    if (!is_callable('imagewebp')) return $original;
    $bytes = @file_get_contents($original);
    $image = $bytes === false ? false : @imagecreatefromstring($bytes);
    if (!$image) return $original;

    $width = imagesx($image);
    $height = imagesy($image);
    $scale = min(1, $edge / max($width, $height));
    $scaled = imagescale($image, max(1, (int) round($width * $scale)), max(1, (int) round($height * $scale)));
    if (!$scaled) return $original;
    imagealphablending($scaled, false);
    imagesavealpha($scaled, true);

    $temporary = tempnam(dirname($original), '.preview-');
    if ($temporary === false) return $original;
    try {
        if (!@imagewebp($scaled, $temporary, 78) || !filesize($temporary)
            || filesize($temporary) >= filesize($original) || !@rename($temporary, $preview)) {
            return $original;
        }
        return $preview;
    } finally {
        if (is_file($temporary)) unlink($temporary);
    }
}

function show_media(int $id, string $key, bool $head): never
{
    $row = query("SELECT m.mime,
            (EXISTS(SELECT 1 FROM items WHERE media_id=m.id AND status='published')
             OR EXISTS(SELECT 1 FROM item_gallery g JOIN items i ON i.id=g.item_id WHERE g.media_id=m.id AND i.status='published')
             OR EXISTS(SELECT 1 FROM items WHERE qris_media_id=m.id AND status='published' AND NOT hide_price AND order_mode='qris')
             OR EXISTS(SELECT 1 FROM testimonials WHERE media_id=m.id AND status='published')
             OR EXISTS(SELECT 1 FROM profile WHERE photo_id=m.id)
             OR EXISTS(SELECT 1 FROM settings WHERE logo_id=m.id)) AS visible
        FROM media m WHERE m.id=? AND m.file_key=?", [$id, $key])->fetch();
    if (!$row || (!$row['visible'] && (!isset($_COOKIE['PORTFOLIOSID']) || !active_admin(false)))) {
        fail(404, 'NOT_FOUND', 'Gambar tidak ditemukan.');
    }
    $path = media_path($key);
    if (!$path || !is_file($path)) {
        fail(404, 'NOT_FOUND', 'Gambar tidak ditemukan.');
    }
    $original = $path;
    $edge = $_GET['preview'] ?? '';
    if (in_array($edge, ['480', '960'], true)) {
        $path = media_preview_path($original, (int) $edge);
    }
    if ($row['visible']) {
        $etag = '"' . basename($path) . '"';
        header('Cache-Control: public, no-cache');
        header('ETag: ' . $etag);
        $matches = array_map('trim', explode(',', $_SERVER['HTTP_IF_NONE_MATCH'] ?? ''));
        if (in_array($etag, $matches, true) || in_array('W/' . $etag, $matches, true) || in_array('*', $matches, true)) {
            http_response_code(304);
            exit;
        }
    }
    header('Content-Type: ' . ($path === $original ? $row['mime'] : 'image/webp'));
    header('Content-Length: ' . filesize($path));
    header("Content-Security-Policy: default-src 'none'; sandbox");
    if (!$head) {
        readfile($path);
    }
    exit;
}
