<?php
declare(strict_types=1);

const SESSION_IDLE = 1800;
const SESSION_MAX = 43200;

function start_session(string $sameSite = 'Strict'): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $secure = portfolio_config()['secure_cookies'] ?? true;
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    session_cache_limiter('');
    session_name('PORTFOLIOSID');
    session_set_cookie_params(['lifetime' => 0, 'path' => '/api/', 'secure' => $secure, 'httponly' => true, 'samesite' => $sameSite]);
    session_start();
}

function csrf_token(): string
{
    return $_SESSION['csrf'] ??= bin2hex(random_bytes(32));
}

function check_csrf(): void
{
    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!hash_equals(csrf_token(), $token)) {
        fail(403, 'CSRF', 'Sesi formulir berubah. Muat ulang halaman dan coba lagi.');
    }
}

function reset_session(): void
{
    $_SESSION = [];
    session_regenerate_id(true);
}

function active_admin(bool $required = true): ?array
{
    start_session();
    if (isset($_SESSION['admin_id'])) {
        $now = time();
        $admin = query('SELECT id, username, email, session_version FROM admins WHERE id = ? AND active = 1',
            [$_SESSION['admin_id']])->fetch();
        if ($admin && (int) $admin['session_version'] === ($_SESSION['admin_version'] ?? 0) &&
            $now - ($_SESSION['last_seen'] ?? 0) < SESSION_IDLE && $now - ($_SESSION['started'] ?? 0) < SESSION_MAX) {
            $_SESSION['last_seen'] = $now;
            return ['id' => (int) $admin['id'], 'username' => $admin['username'], 'email' => $admin['email']];
        }
        reset_session();
    }
    if ($required) {
        fail(401, 'AUTH_REQUIRED', 'Sesi berakhir atau belum masuk. Silakan masuk kembali.');
    }
    return null;
}

function rate_limit_login(string $identifier, string $scope = 'login'): void
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    $now = time();
    $prefix = $scope === 'login' ? '' : $scope . ':';
    $limits = [
        hash('sha256', $prefix . 'ip:' . $ip) => 28,
        hash('sha256', $prefix . 'login:' . $ip . ':' . mb_strtolower($identifier)) => 7,
    ];
    $limited = transaction(function () use ($limits, $now) {
        $limited = false;
        foreach ($limits as $bucket => $max) {
            query(
                'INSERT INTO login_limits (bucket, attempts, window_end) VALUES (?, 1, ?)
                 ON DUPLICATE KEY UPDATE attempts = IF(window_end <= ?, 1, LEAST(attempts + 1, 65000)),
                   window_end = IF(window_end <= ?, ?, window_end)',
                [$bucket, $now + 900, $now, $now, $now + 900],
            );
            $attempts = (int) query('SELECT attempts FROM login_limits WHERE bucket = ?', [$bucket])->fetchColumn();
            $limited = $limited || $attempts > $max;
        }
        return $limited;
    });
    if (random_int(1, 100) === 1) {
        query('DELETE FROM login_limits WHERE window_end < ? LIMIT 1000', [$now - 900]);
    }
    if ($limited) {
        header('Retry-After: 900');
        fail(429, 'RATE_LIMIT', 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.');
    }
}

function audit(array $actor, string $action, string $entity, string $label): void
{
    query('INSERT INTO audit_log (admin_id, actor, action, entity, label) VALUES (?, ?, ?, ?, ?)',
        [$actor['id'], $actor['username'], $action, $entity, mb_substr($label, 0, 200)]);
}

function auth_login(): never
{
    start_session();
    check_csrf();
    $input = payload();
    $identifier = field_text($input, 'identifier', 'Email atau nama pengguna', 180, true);
    $password = $input['password'] ?? '';
    $password = is_string($password) && strlen($password) <= 1024 ? $password : '';
    rate_limit_login($identifier);
    $field = str_contains($identifier, '@') ? 'email' : 'username';
    $admin = query('SELECT * FROM admins WHERE ' . $field . ' = ? AND active = 1', [$identifier])->fetch();
    // Jalankan verifikasi dengan biaya yang sama untuk identitas yang tidak terdaftar.
    $dummyHash = '$2y$12$KyCrn7B2Ebv23F7EFQgcIOMQcYCfOkzRXKy6Joqx8eIytj90G0fBK';
    $verified = password_verify($password, $admin['password_hash'] ?? $dummyHash);
    if (!$admin || !$verified) {
        fail(401, 'LOGIN_FAILED', 'Email, nama pengguna, atau kata sandi tidak sesuai.');
    }
    if (password_needs_rehash($admin['password_hash'], PASSWORD_DEFAULT)) {
        query('UPDATE admins SET password_hash = ? WHERE id = ? AND password_hash = ?',
            [password_hash($password, PASSWORD_DEFAULT), $admin['id'], $admin['password_hash']]);
    }
    establish_admin_session($admin);
    send_json(['user' => ['id' => (int) $admin['id'], 'username' => $admin['username'], 'email' => $admin['email']], 'csrf' => csrf_token()]);
}

function establish_admin_session(array $admin): void
{
    reset_session();
    $_SESSION['admin_id'] = (int) $admin['id'];
    $_SESSION['admin_version'] = (int) $admin['session_version'];
    $_SESSION['started'] = $_SESSION['last_seen'] = time();
}

function new_password(mixed $password): string
{
    // bcrypt pada PHP menganggap maksimal 72 byte.
    if (!is_string($password) || strlen($password) < 12 || strlen($password) > 72 || str_contains($password, "\0")) {
        invalid('Kata sandi harus berisi 12–72 byte.');
    }
    return $password;
}

function change_password(array $admin): never
{
    $input = payload();
    $old = $input['current_password'] ?? '';
    $password = new_password($input['password'] ?? null);
    if ($old === $password) {
        invalid('Gunakan kata sandi baru yang berbeda.');
    }
    $version = transaction(function () use ($old, $password, $admin) {
        $row = query('SELECT password_hash, session_version FROM admins WHERE id = ? FOR UPDATE', [$admin['id']])->fetch();
        if (!is_string($old) || strlen($old) > 1024 || !$row || !password_verify($old, $row['password_hash'])) {
            invalid('Kata sandi lama tidak sesuai.');
        }
        query('UPDATE admins SET password_hash = ?, session_version = session_version + 1 WHERE id = ?',
            [password_hash($password, PASSWORD_DEFAULT), $admin['id']]);
        audit($admin, 'password', 'security', 'Kata sandi diperbarui');
        return (int) $row['session_version'] + 1;
    });
    reset_session();
    $_SESSION['admin_id'] = $admin['id'];
    $_SESSION['admin_version'] = $version;
    $_SESSION['started'] = $_SESSION['last_seen'] = time();
    send_json(['csrf' => csrf_token()]);
}

function change_admin_email(array $admin): never
{
    $input = payload();
    $email = strtolower(field_email($input, 'email', true));
    $password = $input['current_password'] ?? null;
    rate_limit_login((string) $admin['id'], 'admin-email');

    try {
        $updated = transaction(function () use ($admin, $email, $password) {
            $row = query('SELECT * FROM admins WHERE id=? AND active=1 FOR UPDATE', [$admin['id']])->fetch();
            if (!$row || !is_string($password) || strlen($password) > 1024
                || !password_verify($password, $row['password_hash'])) {
                invalid('Kata sandi saat ini tidak sesuai.');
            }
            if (strtolower($row['email']) === $email) invalid('Masukkan alamat email yang berbeda.');
            query('UPDATE admins SET email=?, session_version=session_version+1 WHERE id=?', [$email, $admin['id']]);
            audit($admin, 'update', 'security', 'Email login admin diperbarui');
            $row['session_version']++;
            $row['email'] = $email;
            return $row;
        });
    } catch (PDOException $error) {
        if (($error->errorInfo[1] ?? null) === 1062) fail(409, 'EMAIL_IN_USE', 'Email sudah digunakan oleh akun admin lain.');
        throw $error;
    }
    establish_admin_session($updated);
    send_json(['email' => $email, 'csrf' => csrf_token()]);
}

function create_first_admin(string $username, string $email, string $password): void
{
    if (!preg_match('/^[a-zA-Z0-9][a-zA-Z0-9_.-]{2,59}$/D', $username)) {
        invalid('Nama pengguna harus 3–60 karakter dengan huruf, angka, titik, garis bawah, atau tanda hubung.');
    }
    if (strlen($email) > 180 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        invalid('Alamat email tidak valid.');
    }
    new_password($password);
    transaction(function () use ($username, $email, $password) {
        query('SELECT id FROM settings WHERE id = 1 FOR UPDATE')->fetchColumn();
        if (query('SELECT 1 FROM admins LIMIT 1')->fetchColumn()) {
            fail(409, 'ALREADY_SETUP', 'Admin pertama sudah tersedia. Setup dinonaktifkan.');
        }
        query('INSERT INTO admins (username, email, password_hash) VALUES (?, ?, ?)',
            [$username, $email, password_hash($password, PASSWORD_DEFAULT)]);
    });
}
