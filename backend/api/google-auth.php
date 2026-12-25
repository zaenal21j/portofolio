<?php
declare(strict_types=1);

function google_login_config(): ?array
{
    $config = portfolio_config()['google_login'] ?? [];
    if (!is_callable('curl_init') || empty($config['client_id']) || empty($config['client_secret'])
        || !preg_match('~^https://[a-z0-9.-]+/api/auth/google/callback$~D', $config['redirect_uri'] ?? '')) {
        return null;
    }
    return $config;
}

function google_request(string $url, array $options): array
{
    $request = curl_init($url);
    curl_setopt_array($request, $options + [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10]);
    $body = curl_exec($request);
    if (!is_string($body) || curl_getinfo($request, CURLINFO_RESPONSE_CODE) !== 200) {
        throw new RuntimeException('Google authentication request failed.');
    }
    return json_decode($body, true, 16, JSON_THROW_ON_ERROR);
}

function google_login(bool $callback): never
{
    $config = google_login_config();
    if (!$config) fail(404, 'NOT_FOUND', 'Login Google belum tersedia.');

    if (!$callback) {
        start_session('Lax');
        $state = bin2hex(random_bytes(32));
        $verifier = bin2hex(random_bytes(32));
        $_SESSION['google_login'] = ['state' => $state, 'verifier' => $verifier, 'expires' => time() + 600];
        header('Location: https://accounts.google.com/o/oauth2/v2/auth?' . http_build_query([
            'client_id' => $config['client_id'], 'redirect_uri' => $config['redirect_uri'],
            'response_type' => 'code', 'scope' => 'openid email', 'state' => $state,
            'code_challenge' => rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '='),
            'code_challenge_method' => 'S256', 'prompt' => 'select_account',
        ], '', '&', PHP_QUERY_RFC3986), true, 303);
        exit;
    }

    start_session();
    $pending = $_SESSION['google_login'] ?? null;
    $state = $_GET['state'] ?? null;
    $code = $_GET['code'] ?? null;
    if (!$pending || $pending['expires'] < time() || !is_string($state) || !hash_equals($pending['state'], $state)) {
        header('Location: /admin/login/?google_error=1', true, 303);
        exit;
    }
    unset($_SESSION['google_login']);
    try {
        if (!is_string($code) || $code === '' || strlen($code) > 4096) {
            throw new RuntimeException('Missing Google authorization code.');
        }
        $token = google_request('https://oauth2.googleapis.com/token', [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => http_build_query([
                'code' => $code, 'client_id' => $config['client_id'], 'client_secret' => $config['client_secret'],
                'redirect_uri' => $config['redirect_uri'], 'grant_type' => 'authorization_code',
                'code_verifier' => $pending['verifier'],
            ]),
        ]);
        $accessToken = $token['access_token'] ?? '';
        if (!is_string($accessToken) || !preg_match('~^[A-Za-z0-9._\~+/=-]+$~D', $accessToken)) {
            throw new RuntimeException('Invalid Google access token.');
        }
        $identity = google_request('https://openidconnect.googleapis.com/v1/userinfo', [
            CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $accessToken],
        ]);
        $email = strtolower((string) ($identity['email'] ?? ''));
        if (($identity['email_verified'] ?? false) !== true || !str_ends_with($email, '@gmail.com')) {
            throw new RuntimeException('Google identity is not an eligible Gmail account.');
        }
        $admin = query('SELECT id, username, email, session_version FROM admins WHERE email = ? AND active = 1', [$email])->fetch();
        if (!$admin || strtolower($admin['email']) !== $email) {
            throw new RuntimeException('Google account is not registered as admin.');
        }
        audit($admin, 'login', 'security', 'Admin masuk melalui Google');
        establish_admin_session($admin);
        header('Location: /admin/', true, 303);
    } catch (Throwable) {
        header('Location: /admin/login/?google_error=1', true, 303);
    }
    exit;
}
