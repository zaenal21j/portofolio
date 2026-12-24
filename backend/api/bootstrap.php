<?php
declare(strict_types=1);

ini_set('display_errors', '0');
ini_set('log_errors', '1');

final class ApiException extends RuntimeException
{
    public function __construct(public int $status, public string $apiCode, string $message)
    {
        parent::__construct($message);
    }
}

function fail(int $status, string $code, string $message): never
{
    throw new ApiException($status, $code, $message);
}

function send_json(mixed $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['data' => $data], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    exit;
}

function show_error(ApiException $error): never
{
    http_response_code($error->status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => ['code' => $error->apiCode, 'message' => $error->getMessage()]], JSON_UNESCAPED_UNICODE);
    exit;
}

function portfolio_config(): array
{
    static $config;
    if (is_array($config)) {
        return $config;
    }
    $override = getenv('PORTFOLIO_CONFIG');
    $path = realpath($override ?: dirname(__DIR__, 2) . '/portfolio-config.php');
    $docRoot = realpath($_SERVER['DOCUMENT_ROOT'] ?? '') ?: '';
    if ($path === false || !is_readable($path) || ($docRoot !== '' && str_starts_with($path, $docRoot . DIRECTORY_SEPARATOR))) {
        fail(503, 'SETUP_REQUIRED', 'Backend belum dikonfigurasi. Ikuti panduan pemasangan portofolio.');
    }
    $values = require $path;
    if (!is_array($values) || !isset($values['dsn'], $values['db_user'], $values['db_password'], $values['storage_dir'])) {
        fail(503, 'SETUP_REQUIRED', 'Konfigurasi backend belum lengkap.');
    }
    return $config = $values;
}

function db(): PDO
{
    static $pdo;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $config = portfolio_config();
    try {
        $pdo = new PDO($config['dsn'], $config['db_user'], $config['db_password'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        $pdo->exec("SET time_zone = '+00:00'");
    } catch (PDOException $error) {
        error_log('Portfolio database unavailable: ' . $error->getCode());
        fail(503, 'SETUP_REQUIRED', 'Basis data belum tersedia. Periksa konfigurasi pemasangan.');
    }
    return $pdo;
}

function query(string $sql, array $params = []): PDOStatement
{
    $statement = db()->prepare($sql);
    $statement->execute($params);
    return $statement;
}

function transaction(callable $operation): mixed
{
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $result = $operation();
        $pdo->commit();
        return $result;
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $error;
    }
}

function payload(): array
{
    if (!str_starts_with(strtolower($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json')) {
        fail(415, 'FORMAT', 'Gunakan format JSON.');
    }
    $raw = file_get_contents('php://input', false, null, 0, 262145);
    if ($raw === false || strlen($raw) > 262144) {
        fail(413, 'SIZE', 'Ukuran permintaan terlalu besar.');
    }
    try {
        $input = json_decode($raw, true, 32, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        fail(400, 'INVALID_JSON', 'Format data tidak valid.');
    }
    if (!is_array($input)) {
        fail(400, 'INVALID_JSON', 'Format data tidak valid.');
    }
    return $input;
}

function invalid(string $message): never
{
    fail(422, 'VALIDATION', $message);
}

function field_text(array $input, string $key, string $label, int $limit, bool $required = false): string
{
    $value = $input[$key] ?? '';
    if (!is_string($value) || !mb_check_encoding($value, 'UTF-8') || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $value)) {
        invalid($label . ' tidak valid.');
    }
    $value = trim($value);
    if (($required && $value === '') || mb_strlen($value) > $limit) {
        invalid($label . ' harus diisi sesuai batas ' . $limit . ' karakter.');
    }
    return $value;
}

function field_choice(array $input, string $key, string $label, array $options): string
{
    $value = $input[$key] ?? null;
    if (!in_array($value, $options, true)) {
        invalid($label . ' tidak valid.');
    }
    return $value;
}

function field_int(array $input, string $key, string $label, int $min, int $max): int
{
    $raw = $input[$key] ?? null;
    $value = is_int($raw) || is_string($raw) ? filter_var($raw, FILTER_VALIDATE_INT) : false;
    if ($value === false || $value < $min || $value > $max) {
        invalid(sprintf('%s harus antara %s dan %s.', $label, $min, $max));
    }
    return $value;
}

function field_bool(array $input, string $key, string $label): bool
{
    $value = $input[$key] ?? null;
    if (!is_bool($value)) {
        invalid($label . ' tidak valid.');
    }
    return $value;
}

function field_email(array $input, string $key, bool $required = false): string
{
    $email = field_text($input, $key, 'Email', 180, $required);
    if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        invalid('Alamat email tidak valid.');
    }
    return $email;
}

function field_socials(array $input): string
{
    $values = $input['socials'] ?? [];
    if (!is_array($values)) {
        invalid('Tautan media sosial tidak valid.');
    }
    $socials = [];
    foreach (['instagram', 'youtube', 'tiktok', 'linkedin', 'github'] as $network) {
        $value = field_text($values, $network, 'Tautan ' . $network, 300);
        if ($value === '') {
            continue;
        }
        if (!filter_var($value, FILTER_VALIDATE_URL) || strtolower(parse_url($value, PHP_URL_SCHEME) ?? '') !== 'https') {
            invalid('Tautan ' . $network . ' harus memakai HTTPS.');
        }
        $socials[$network] = $value;
    }
    return json_encode((object) $socials, JSON_THROW_ON_ERROR);
}

function require_schema(): void
{
    if (!query('SELECT id FROM settings WHERE id = 1')->fetchColumn()) {
        fail(503, 'SETUP_REQUIRED', 'Skema portofolio belum dipasang.');
    }
}

function api_headers(): void
{
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: same-origin');
}

function storage_dir(): string
{
    $path = realpath(portfolio_config()['storage_dir']);
    $docRoot = realpath($_SERVER['DOCUMENT_ROOT'] ?? '') ?: '';
    if ($path === false || !is_dir($path) || !is_writable($path) ||
        ($docRoot !== '' && ($path === $docRoot || str_starts_with($path, $docRoot . DIRECTORY_SEPARATOR)))) {
        fail(503, 'STORAGE', 'Folder media di luar root web belum bisa diakses.');
    }
    return $path;
}
