<?php
declare(strict_types=1);

function sumopod_config(): array
{
    $row = query('SELECT enabled, mode, api_key, webhook_token, base_url FROM payment_settings WHERE id=1')->fetch();
    if (!$row) return [];
    $row['api_key'] = payment_decrypt($row['api_key']);
    $row['webhook_token'] = payment_decrypt($row['webhook_token']);
    return $row;
}

function payment_key(): string
{
    $config = portfolio_config();
    $secret = !empty($config['payment_encryption_key']) ? $config['payment_encryption_key'] : $config['db_password'];
    if (!is_string($secret) || strlen($secret) < 16) {
        fail(503, 'PAYMENT_CONFIG', 'Isi payment_encryption_key privat minimal 16 karakter.');
    }
    return hash('sha256', $secret, true);
}

function payment_encrypt(string $value): string
{
    if ($value === '') return '';
    $iv = random_bytes(12);
    $tag = '';
    $cipher = openssl_encrypt($value, 'aes-256-gcm', payment_key(), OPENSSL_RAW_DATA, $iv, $tag);
    if ($cipher === false) fail(500, 'PAYMENT_CONFIG', 'Kredensial gagal disimpan.');
    return base64_encode($iv . $tag . $cipher);
}

function payment_decrypt(string $value): string
{
    if ($value === '') return '';
    $bytes = base64_decode($value, true);
    if ($bytes === false || strlen($bytes) < 29) fail(503, 'PAYMENT_CONFIG', 'Kredensial pembayaran tidak valid.');
    $plain = openssl_decrypt(substr($bytes, 28), 'aes-256-gcm', payment_key(), OPENSSL_RAW_DATA, substr($bytes, 0, 12), substr($bytes, 12, 16));
    if ($plain === false) fail(503, 'PAYMENT_CONFIG', 'Kunci enkripsi pembayaran tidak cocok.');
    return $plain;
}

function save_sumopod(array $admin): array
{
    $input = payload();
    $url = rtrim(field_text($input, 'base_url', 'URL website', 500), '/');
    $parts = $url === '' ? [] : parse_url($url);
    if ($url !== '' && (!filter_var($url, FILTER_VALIDATE_URL) || ($parts['scheme'] ?? '') !== 'https'
        || empty($parts['host']) || isset($parts['user']) || isset($parts['query']) || isset($parts['fragment'])
        || !in_array($parts['path'] ?? '', ['', '/'], true))) {
        invalid('Gunakan origin HTTPS publik, misalnya https://domain.com.');
    }
    $enabled = field_bool($input, 'enabled', 'Status');
    $api = field_text($input, 'api_key', 'API key', 500);
    $token = field_text($input, 'webhook_token', 'Webhook token', 500);
    transaction(function () use ($admin, $url, $enabled, $api, $token) {
        $row = query('SELECT * FROM payment_settings WHERE id=1 FOR UPDATE')->fetch();
        $key = $api !== '' ? payment_encrypt($api) : $row['api_key'];
        $hook = $token !== '' ? payment_encrypt($token) : $row['webhook_token'];
        if ($enabled && (!$key || !$hook || !$url)) invalid('Lengkapi API key, webhook token, dan URL website.');
        query("UPDATE payment_settings SET enabled=?, api_key=?, webhook_token=?, base_url=? WHERE id=1", [(int) $enabled, $key, $hook, $url]);
        audit($admin, 'update', 'settings', 'Konfigurasi Sumopod');
    });
    return ['saved' => true];
}

function sumopod_ready(): bool
{
    $config = sumopod_config();
    return !empty($config['enabled']) && ($config['mode'] ?? '') === 'sandbox'
        && !empty($config['api_key']) && !empty($config['webhook_token'])
        && str_starts_with($config['base_url'] ?? '', 'https://');
}

function sumopod_create(): array
{
    if (!sumopod_ready()) {
        fail(503, 'PAYMENT_UNAVAILABLE', 'Pembayaran Sumopod belum diaktifkan.');
    }
    $input = payload();
    $id = field_int($input, 'item_id', 'Produk', 1, PHP_INT_MAX);
    $key = field_text($input, 'request_key', 'Kode permintaan', 64, true);
    if (!preg_match('/^[a-f0-9]{32,64}$/D', $key)) {
        invalid('Kode permintaan tidak valid.');
    }
    rate_limit_login('sumopod-checkout', 'purchase');
    $payment = transaction(function () use ($id, $key, $input) {
        $item = query("SELECT title, price, discount_price, hide_price, order_mode FROM items WHERE id=? AND status='published' FOR UPDATE", [$id])->fetch();
        if (!$item || $item['hide_price'] || $item['order_mode'] !== 'sumopod') {
            fail(404, 'NOT_FOUND', 'Produk tidak tersedia untuk pembayaran.');
        }
        [$delivery, $email] = checkout_delivery($id, $input);
        $existing = query('SELECT * FROM gateway_payments WHERE request_key=?', [$key])->fetch();
        if ($existing) {
            if ((int) $existing['item_id'] !== $id) fail(409, 'CONFLICT', 'Kode permintaan telah digunakan.');
            if (delivery_installed()) {
                $record = query('SELECT mode,email FROM digital_deliveries WHERE payment_id=?', [$existing['id']])->fetch();
                if ($record && ($record['mode'] !== 'sumopod' || $record['email'] !== $email)) {
                    fail(409, 'CONFLICT', 'Kode checkout sudah digunakan.');
                }
            }
            return $existing;
        }
        $amount = (int) ($item['discount_price'] ?? $item['price']);
        if ($amount < 1) invalid('Harga produk belum tersedia.');
        $reference = 'PF-' . bin2hex(random_bytes(16));
        $secret = bin2hex(random_bytes(32));
        query("INSERT INTO gateway_payments (item_id, request_key, reference, access_key, amount, status) VALUES (?, ?, ?, ?, ?, 'creating')",
            [$id, $key, $reference, $secret, $amount]);
        record_digital_delivery((int) db()->lastInsertId(), $item, $delivery, $email, 'sumopod');
        return query('SELECT * FROM gateway_payments WHERE reference=?', [$reference])->fetch();
    });
    if ($payment['status'] === 'creating') {
        // Claim before contacting the provider to prevent duplicate charges on retries.
        $claim = query("UPDATE gateway_payments SET status='dispatching' WHERE id=? AND status='creating'", [$payment['id']]);
        if ($claim->rowCount()) {
            $config = sumopod_config();
            $return = rtrim($config['base_url'], '/') . '/?pembayaran=' . $payment['access_key'];
            $body = json_encode(['order_id' => $payment['reference'], 'amount' => (int) $payment['amount'],
                'currency' => 'IDR', 'payment_method_type_code' => 'QRIS',
                'success_return_url' => $return, 'cancel_return_url' => $return], JSON_THROW_ON_ERROR);
            $curl = curl_init('https://api-pay-sandbox.sumopod.com/api/v1/payments');
            curl_setopt_array($curl, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true,
                CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'X-Api-Key: ' . $config['api_key']],
                CURLOPT_POSTFIELDS => $body, CURLOPT_TIMEOUT => 10, CURLOPT_FOLLOWLOCATION => false,
                CURLOPT_PROTOCOLS => CURLPROTO_HTTPS]);
            $response = curl_exec($curl);
            $status = curl_getinfo($curl, CURLINFO_HTTP_CODE);
            curl_close($curl);
            $decoded = is_string($response) ? json_decode($response, true) : null;
            $data = $decoded['data'] ?? $decoded;
            $url = $data['payment_link_url'] ?? '';
            $provider = $data['payment_id'] ?? '';
            $host = is_string($url) ? parse_url($url, PHP_URL_HOST) : null;
            $valid = is_string($host) && ($host === 'sumopod.com' || str_ends_with($host, '.sumopod.com'))
                && parse_url($url, PHP_URL_SCHEME) === 'https' && !parse_url($url, PHP_URL_USER);
            if ($status >= 200 && $status < 300 && $valid && is_string($provider) && $provider !== '' && strlen($provider) <= 200 && strlen($url) <= 1500) {
                query("UPDATE gateway_payments SET provider_id=?, checkout_url=?, status=IF(status='dispatching','pending',status) WHERE id=?",
                    [$provider, $url, $payment['id']]);
            } else {
                query("UPDATE gateway_payments SET status='review' WHERE id=? AND status='dispatching'", [$payment['id']]);
            }
        }
    }
    return sumopod_view(query('SELECT * FROM gateway_payments WHERE id=?', [$payment['id']])->fetch());
}

function sumopod_view(array $payment): array
{
    return ['access_key' => $payment['access_key'], 'status' => $payment['status'],
        'amount' => (int) $payment['amount'], 'checkout_url' => $payment['checkout_url']];
}

function sumopod_webhook(): never
{
    $config = sumopod_config();
    $token = $_SERVER['HTTP_X_WEBHOOK_TOKEN'] ?? '';
    if (empty($config['webhook_token']) || !hash_equals($config['webhook_token'], $token)) {
        fail(401, 'WEBHOOK_UNVERIFIED', 'Webhook tidak valid.');
    }
    $input = payload();
    $type = $input['event_type'] ?? $input['type'] ?? '';
    $data = $input['data'] ?? [];
    if ($type === 'payment.test') send_json(['received' => true]);
    $states = ['payment.completed' => 'paid', 'payment.failed' => 'failed', 'payment.expired' => 'expired'];
    if (!isset($states[$type]) || !is_array($data)) invalid('Event pembayaran tidak valid.');
    $reference = field_text($data, 'order_id', 'Referensi', 64, true);
    $provider = field_text($data, 'payment_id', 'ID pembayaran', 200, true);
    $amount = field_int($data, 'amount', 'Jumlah', 1, 2000000000);
    $deliveryEnabled = delivery_installed();
    $paymentId = transaction(function () use ($deliveryEnabled, $reference, $provider, $amount, $states, $type) {
        $row = query('SELECT * FROM gateway_payments WHERE reference=? FOR UPDATE', [$reference])->fetch();
        if (!$row || (int) $row['amount'] !== $amount || ($row['provider_id'] && $row['provider_id'] !== $provider)) {
            fail(409, 'PAYMENT_MISMATCH', 'Data pembayaran tidak cocok.');
        }
        if ($deliveryEnabled && query("SELECT 1 FROM digital_deliveries WHERE payment_id=? AND mode='manual'", [$row['id']])->fetchColumn()) {
            fail(409, 'PAYMENT_MISMATCH', 'Pembayaran ini menggunakan verifikasi manual.');
        }
        if ($row['status'] === 'paid') return (int) $row['id'];
        query('UPDATE gateway_payments SET status=?, provider_id=? WHERE id=?', [$states[$type], $provider, $row['id']]);
        return (int) $row['id'];
    });
    if ($deliveryEnabled && $states[$type] === 'paid') send_digital_delivery($paymentId);
    send_json(['received' => true]);
}

function sumopod_status(): array
{
    $key = $_GET['key'] ?? '';
    if (!is_string($key) || !preg_match('/^[a-f0-9]{64}$/D', $key)) fail(404, 'NOT_FOUND', 'Pembayaran tidak ditemukan.');
    $row = query('SELECT * FROM gateway_payments WHERE access_key=?', [$key])->fetch();
    if (!$row) fail(404, 'NOT_FOUND', 'Pembayaran tidak ditemukan.');
    return sumopod_view($row);
}
