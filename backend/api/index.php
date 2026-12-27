<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';
require __DIR__ . '/auth.php';
require __DIR__ . '/google-auth.php';
require __DIR__ . '/content.php';
require __DIR__ . '/media.php';
require __DIR__ . '/demo-access.php';
require __DIR__ . '/sumopod.php';
require __DIR__ . '/digital-delivery.php';
require __DIR__ . '/visitor-stats.php';
require __DIR__ . '/github-import.php';

api_headers();

try {
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
    $path = is_string($uri) && str_starts_with($uri, '/api/') ? trim(substr($uri, strlen('/api/')), '/') : '';
    require_schema();

    if ($path === 'payments/sumopod/webhook' && $method === 'POST') sumopod_webhook();
    if ($path === 'payments/sumopod/create' && $method === 'POST') send_json(sumopod_create());
    if ($path === 'payments/sumopod/status' && $method === 'GET') send_json(sumopod_status());
    if ($path === 'public/payment-config' && $method === 'GET') send_json(['enabled' => sumopod_ready()]);
    if ($path === 'public/manual-checkout' && $method === 'POST') send_json(create_manual_delivery(), 201);
    if ($path === 'public/demo-access' && $method === 'POST') send_json(request_demo_access());
    if ($path === 'public/portfolio' && $method === 'GET') {
        $portfolio = get_public_portfolio();
        if (($_GET['visit'] ?? '') === '1') record_visitor();
        send_json($portfolio);
    }
    if ($path === 'public/theme' && $method === 'GET') {
        $identity = query('SELECT tone, logo_id FROM settings WHERE id = 1')->fetch();
        send_json(['tone' => $identity['tone'], 'logo' => media_ref($identity['logo_id'] ? (int) $identity['logo_id'] : null)]);
    }
    if (preg_match('~^media/([1-9][0-9]{0,9})/([a-z0-9.]+)$~D', $path, $matches) && in_array($method, ['GET', 'HEAD'], true)) {
        show_media((int) $matches[1], $matches[2], $method === 'HEAD');
    }
    if ($method === 'GET' && in_array($path, ['auth/google', 'auth/google/callback'], true)) {
        google_login($path === 'auth/google/callback');
    }
    if ($path === 'auth/session' && $method === 'GET') {
        $user = active_admin(false);
        $setup = $user === null && !query('SELECT 1 FROM admins LIMIT 1')->fetchColumn();
        if ($setup) {
            fail(503, 'SETUP_REQUIRED', 'Admin pertama belum dibuat. Ikuti panduan pemasangan.');
        }
        send_json(['user' => $user, 'csrf' => csrf_token(), 'google_login' => google_login_config() !== null]);
    }
    if ($path === 'auth/login' && $method === 'POST') {
        auth_login();
    }
    if ($path === 'setup/first-admin' && $method === 'POST') {
        $config = portfolio_config();
        $hash = $config['setup_token_hash'] ?? '';
        if (!$hash || !($config['secure_cookies'] ?? true) || empty($_SERVER['HTTPS']) || $_SERVER['HTTPS'] === 'off' ||
            query('SELECT 1 FROM admins LIMIT 1')->fetchColumn()) {
            fail(404, 'NOT_FOUND', 'Rute tidak ditemukan.');
        }
        $input = payload();
        $token = field_text($input, 'token', 'Token setup', 150, true);
        rate_limit_login('setup-first-admin');
        if (!hash_equals($hash, hash('sha256', $token))) {
            fail(403, 'SETUP_TOKEN', 'Token setup tidak sesuai.');
        }
        create_first_admin(field_text($input, 'username', 'Nama pengguna', 60, true), field_email($input, 'email', true), new_password($input['password'] ?? null));
        send_json(['created' => true], 201);
    }
    if ($path === 'auth/logout' && $method === 'POST') {
        $admin = active_admin();
        check_csrf();
        audit($admin, 'logout', 'security', 'Admin keluar');
        reset_session();
        $cookie = session_get_cookie_params();
        setcookie(session_name(), '', ['expires' => 1, 'path' => $cookie['path'], 'secure' => $cookie['secure'],
            'httponly' => true, 'samesite' => 'Strict']);
        session_destroy();
        send_json(['logged_out' => true]);
    }

    if (str_starts_with($path, 'admin/')) {
        $admin = active_admin();
        if ($method !== 'GET') {
            check_csrf();
        }

        if ($path === 'admin/github-import' && $method === 'POST') send_json(github_repository_metadata());
        if ($path === 'admin/visitor-stats/enable' && $method === 'POST') send_json(enable_visitor_stats());
        if ($path === 'admin/visitor-stats' && $method === 'GET') send_json(visitor_stats());

        if (str_starts_with($path, 'admin/digital-delivery')) {
            if (!delivery_installed()) fail(503, 'DELIVERY_SCHEMA', 'Terapkan migrasi 007-digital-delivery.sql.');
            if ($path === 'admin/digital-delivery' && $method === 'GET') {
                send_json(['ready' => delivery_mail_config() !== null, 'products' => delivery_products(),
                    'orders' => query("SELECT p.id,p.reference,p.status,p.amount,d.email,d.mode,d.title,d.status AS email_status
                        FROM digital_deliveries d JOIN gateway_payments p ON p.id=d.payment_id ORDER BY p.id DESC LIMIT 100")->fetchAll()]);
            }
            if ($path === 'admin/digital-delivery' && $method === 'PUT') send_json(save_delivery_product($admin));
            if ($path === 'admin/digital-delivery/verify' && $method === 'POST') send_json(verify_digital_delivery($admin));
        }

        if ($method === 'POST' && preg_match('~^admin/items/([1-9][0-9]{0,9})/duplicate$~D', $path, $matches)) {
            send_json(duplicate_item($admin, (int) $matches[1]), 201);
        }

        if (preg_match('~^admin/(items|testimonials)(?:/([1-9][0-9]{0,9}))?$~D', $path, $matches)) {
            $type = $matches[1];
            $id = isset($matches[2]) ? (int) $matches[2] : null;
            if ($id === null && $method === 'GET') {
                send_json(list_content($type));
            }
            if ($id === null && $method === 'POST') {
                send_json(save_content($admin, $type, null), 201);
            }
            if ($id !== null && $method === 'GET') {
                $rows = decorate_media_rows([content_row($type, $id)]);
                send_json($type === 'items' ? admin_item_placement($rows)[0] : $rows[0]);
            }
            if ($id !== null && $method === 'PUT') {
                send_json(save_content($admin, $type, $id));
            }
            if ($id !== null && $method === 'DELETE') {
                send_json(delete_content($admin, $type, $id));
            }
        }
        if ($path === 'admin/sumopod' && $method === 'PUT') send_json(save_sumopod($admin));
        if ($path === 'admin/sumopod' && $method === 'GET') {
            $config = sumopod_config();
            send_json(['enabled' => sumopod_ready(), 'mode' => $config['mode'] ?? 'sandbox',
                'has_key' => !empty($config['api_key']), 'has_token' => !empty($config['webhook_token']),
                'base_url' => $config['base_url'] ?? '',
                'payments' => query('SELECT reference, amount, status, created_at FROM gateway_payments ORDER BY id DESC LIMIT 50')->fetchAll()]);
        }
        if ($path === 'admin/media' && $method === 'GET') {
            send_json(get_media());
        }
        if ($path === 'admin/sumopod' && $method === 'PUT') send_json(save_sumopod($admin));
        if ($path === 'admin/sumopod' && $method === 'GET') {
            $config = sumopod_config();
            send_json(['enabled' => sumopod_ready(), 'mode' => $config['mode'] ?? 'sandbox',
                'has_key' => !empty($config['api_key']), 'has_token' => !empty($config['webhook_token']),
                'base_url' => $config['base_url'] ?? '',
                'payments' => query('SELECT reference, amount, status, created_at FROM gateway_payments ORDER BY id DESC LIMIT 50')->fetchAll()]);
        }
        if ($path === 'admin/media' && $method === 'POST') {
            send_json(save_media($admin, null), 201);
        }
        if (preg_match('~^admin/media/([1-9][0-9]{0,9})$~D', $path, $matches)) {
            $id = (int) $matches[1];
            if ($method === 'POST') {
                send_json(save_media($admin, $id));
            }
            if ($method === 'DELETE') {
                send_json(delete_media($admin, $id));
            }
        }
        if ($path === 'admin/profile' && $method === 'GET') {
            send_json(profile_data());
        }
        if ($path === 'admin/profile' && $method === 'PUT') {
            send_json(save_profile($admin));
        }
        if ($path === 'admin/google-login' && $method === 'GET') send_json(google_admin_status());
        if ($path === 'admin/google-login' && $method === 'PUT') send_json(save_google_admin_settings($admin));

        if ($path === 'admin/settings' && $method === 'GET') {
            send_json(settings_data());
        }
        if ($path === 'admin/settings' && $method === 'PUT') {
            send_json(save_settings($admin));
        }
        if ($path === 'admin/featured' && $method === 'GET') {
            send_json(get_featured());
        }
        if ($path === 'admin/featured' && $method === 'PUT') {
            send_json(save_featured($admin));
        }
        if ($path === 'admin/dashboard' && $method === 'GET') {
            send_json(get_dashboard());
        }
        if ($path === 'admin/demo-requests' && $method === 'GET') {
            send_json(query('SELECT id, item_id, project_title, email, status, created_at FROM demo_requests ORDER BY id DESC LIMIT 100')->fetchAll());
        }
        if ($path === 'admin/audit' && $method === 'GET') {
            send_json(get_audit());
        }
        if ($path === 'admin/email' && $method === 'POST') change_admin_email($admin);
        if ($path === 'admin/password' && $method === 'POST') {
            change_password($admin);
        }
    }
    fail(404, 'NOT_FOUND', 'Rute tidak ditemukan.');
} catch (ApiException $error) {
    show_error($error);
} catch (PDOException $error) {
    error_log('Portfolio request database error: ' . $error->getCode());
    $apiError = match ((string) $error->getCode()) {
        '42S02' => new ApiException(503, 'SETUP_REQUIRED', 'Skema basis data belum dipasang.'),
        '23000', '40001' => new ApiException(409, 'CONFLICT', 'Data berubah saat disimpan. Muat ulang dan coba lagi.'),
        default => new ApiException(500, 'UNAVAILABLE', 'Terjadi kesalahan pada layanan.'),
    };
    show_error($apiError);
} catch (Throwable $error) {
    error_log('Portfolio request failed: ' . get_class($error) . ' at ' . basename($error->getFile()) . ':' . $error->getLine());
    show_error(new ApiException(500, 'UNAVAILABLE', 'Terjadi kesalahan pada layanan.'));
}
