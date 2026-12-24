<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
$api = getenv('PORTFOLIO_API_DIR') ?: dirname(__DIR__) . '/api';
require $api . '/bootstrap.php';
require $api . '/auth.php';

try {
    require_schema();
    fwrite(STDERR, "Nama pengguna: ");
    $username = trim((string) fgets(STDIN));
    fwrite(STDERR, "Email: ");
    $email = trim((string) fgets(STDIN));
    fwrite(STDERR, "Kata sandi baru (12–72 byte): ");
    $tty = stream_isatty(STDIN) && function_exists('shell_exec') && DIRECTORY_SEPARATOR === '/';
    $terminal = $tty ? trim((string) shell_exec('stty -g')) : '';
    if ($terminal !== '') {
        shell_exec('stty -echo');
    }
    try {
        $password = rtrim((string) fgets(STDIN), "\r\n");
    } finally {
        if ($terminal !== '') {
            shell_exec('stty ' . escapeshellarg($terminal));
        }
        fwrite(STDERR, PHP_EOL);
    }
    create_first_admin($username, $email, $password);
    fwrite(STDOUT, "Admin pertama berhasil dibuat. Setup sudah dinonaktifkan.\n");
} catch (ApiException $error) {
    fwrite(STDERR, $error->getMessage() . PHP_EOL);
    exit(1);
} catch (Throwable $error) {
    fwrite(STDERR, "Pembuatan admin gagal. Periksa konfigurasi basis data dan skema.\n");
    exit(1);
}
