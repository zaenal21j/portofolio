<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli' || !in_array('--contoh', $argv, true)) {
    exit(1);
}

$api = getenv('PORTFOLIO_API_DIR') ?: dirname(__DIR__) . '/api';
$public = getenv('PORTFOLIO_PUBLIC_DIR') ?: dirname(__DIR__, 2) . '/public';
require $api . '/bootstrap.php';
require $api . '/auth.php';
require $api . '/content.php';
require $api . '/media.php';

$examples = [
    ['Kaos Premium Custom', 'physical', 99000, 'Kaos cotton combed yang nyaman dipakai dan tahan lama.', 'kaos', 'Pilihan ukuran S–XXL. Desain dapat disesuaikan.'],
    ['Paket Template Desain Grafis', 'digital', 149000, 'Kumpulan template desain profesional untuk kebutuhan promosi, bisnis, dan media sosial.', 'template', 'Template feed, story, poster, dan promosi digital.'],
    ['Jasa Pembuatan Website', 'service', 2500000, 'Pembuatan website modern, responsif, dan profesional.', 'website', 'Konsultasi, desain responsif, pengembangan, dan panduan penggunaan.'],
    ['Topi Custom Bordir', 'physical', 85000, 'Topi berbahan twill dengan detail bordir sesuai desain Anda.', 'topi', 'Pilihan warna dan posisi bordir.'],
    ['UI Kit Website Modern', 'digital', 199000, 'Komponen antarmuka untuk mempercepat pengerjaan desain website.', 'uikit', 'Komponen, pola halaman, dan panduan penggunaan dalam Figma.'],
    ['Jasa Desain Branding', 'service', 750000, 'Identitas visual untuk usaha, produk, dan media promosi.', 'branding', 'Logo, palet warna, tipografi, dan panduan identitas visual.'],
];

$files = [];
function demo_image(string $source, string $alt, string $altEn): int
{
    global $files;
    $image = is_file($source) ? getimagesize($source) : false;
    if (!$image || !isset(MEDIA_TYPES[$image['mime']])) {
        throw new RuntimeException('Aset contoh tidak tersedia: ' . basename($source));
    }
    $key = bin2hex(random_bytes(24)) . '.' . MEDIA_TYPES[$image['mime']];
    $destination = storage_dir() . '/' . $key;
    if (!copy($source, $destination)) {
        throw new RuntimeException('Aset contoh gagal disalin.');
    }
    $files[] = $key;
    chmod($destination, 0600);
    query('INSERT INTO media (file_key, name, alt, alt_en, mime, size, width, height) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [$key, basename($source), $alt, $altEn, $image['mime'], filesize($destination), $image[0], $image[1]]);
    return (int) db()->lastInsertId();
}

try {
    require_schema();
    $englishFile = is_file(__DIR__ . '/demo-english.json') ? __DIR__ . '/demo-english.json'
        : dirname(__DIR__, 2) . '/src/data/demo-english.json';
    $english = json_decode(file_get_contents($englishFile), true, 32, JSON_THROW_ON_ERROR);
    transaction(function () use ($examples, $english, $public) {
        query('SELECT id FROM settings WHERE id=1 FOR UPDATE');
        if (query('SELECT 1 FROM items LIMIT 1')->fetchColumn() || query("SELECT 1 FROM profile WHERE id=1 AND (description <> '' OR photo_id IS NOT NULL)")->fetchColumn()) {
            throw new RuntimeException('Seed hanya dapat dipakai pada katalog dan profil kosong.');
        }
        $ids = [];
        foreach ($examples as [$title, $category, $price, $description, $file, $details]) {
            $translation = $english['items'][$title];
            $mediaId = demo_image($public . '/images/' . $file . '.webp', $title, $translation['title']);
            query("INSERT INTO items (title, category, description, details, price, status, media_id, english) VALUES (?, ?, ?, ?, ?, 'published', ?, ?)",
                [$title, $category, $description, $details, $price, $mediaId, json_encode($translation, JSON_THROW_ON_ERROR)]);
            $ids[] = (int) db()->lastInsertId();
        }
        query("UPDATE items SET order_mode = 'consultation' WHERE category = 'service'");
        foreach ([1, 2, 3, 0] as $position => $index) {
            query('INSERT INTO featured (item_id, position, active) VALUES (?, ?, 1)', [$ids[$index], $position + 1]);
        }
        $photoId = demo_image($public . '/profile.png', 'Potret profil contoh', $english['profileAlt']);
        query('UPDATE profile SET name=?, description=?, experience=?, availability=?, photo_id=?, skills=?, history=?, english=? WHERE id=1', [
            'Kreator Digital', 'Profil contoh untuk pratinjau karya desain grafis, produk digital, dan pembuatan website.',
            '3+ tahun', 'Tersedia untuk proyek baru', $photoId,
            json_encode(['Desain Grafis', 'UI/UX Design', 'Pembuatan Website', 'Editing Konten'], JSON_THROW_ON_ERROR),
            json_encode([['title' => 'Freelance Creative Designer', 'period' => '2022 – sekarang'],
                ['title' => 'Web Developer Freelance', 'period' => '2021 – 2022']], JSON_THROW_ON_ERROR),
            json_encode($english['profile'], JSON_THROW_ON_ERROR),
        ]);
        query("UPDATE settings SET brand = 'Portofolio Profesional · Contoh', english=? WHERE id=1",
            [json_encode($english['settings'], JSON_THROW_ON_ERROR)]);
    });
    fwrite(STDOUT, "Enam contoh ditambahkan. Kontak dan testimoni tetap kosong.\n");
} catch (Throwable $error) {
    foreach ($files as $key) {
        remove_media_file($key);
    }
    fwrite(STDERR, 'Seed gagal: ' . $error->getMessage() . PHP_EOL);
    exit(1);
}
