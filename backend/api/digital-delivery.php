<?php
declare(strict_types=1);

function delivery_installed(): bool
{
    static $installed;
    return $installed ??= (int) query("SELECT COUNT(*) FROM information_schema.tables
        WHERE table_schema=DATABASE() AND table_name IN ('digital_delivery_products','digital_deliveries')")->fetchColumn() === 2;
}

function delivery_mail_config(): ?array
{
    $config = portfolio_config()['delivery_mail'] ?? [];
    if (!filter_var($config['from'] ?? '', FILTER_VALIDATE_EMAIL)
        || empty($config['api_key']) || !is_callable('curl_init')) return null;
    return $config;
}

function delivery_products(): array
{
    return query("SELECT i.id,i.title,d.product_url,d.message FROM items i LEFT JOIN digital_delivery_products d
        ON d.item_id=i.id WHERE i.category='digital' ORDER BY i.title")->fetchAll();
}

function save_delivery_product(array $admin): array
{
    $input = payload();
    $id = field_int($input, 'item_id', 'Produk', 1, PHP_INT_MAX);
    $url = field_text($input, 'product_url', 'Link produk', 1500);
    $message = field_text($input, 'message', 'Pesan email', 4000);
    if ($url !== '' && (!filter_var($url, FILTER_VALIDATE_URL) || parse_url($url, PHP_URL_SCHEME) !== 'https'
        || parse_url($url, PHP_URL_USER) !== null)) invalid('Gunakan link produk HTTPS yang valid.');
    transaction(function () use ($admin, $id, $url, $message) {
        if (!query("SELECT id FROM items WHERE id=? AND category='digital' FOR UPDATE", [$id])->fetchColumn()) {
            fail(404, 'NOT_FOUND', 'Produk digital tidak ditemukan.');
        }
        if ($url === '') query('DELETE FROM digital_delivery_products WHERE item_id=?', [$id]);
        else query('INSERT INTO digital_delivery_products (item_id,product_url,message) VALUES (?,?,?)
            ON DUPLICATE KEY UPDATE product_url=VALUES(product_url),message=VALUES(message)', [$id, $url, $message]);
        audit($admin, 'update', 'payments', 'Pengiriman produk digital diperbarui');
    });
    return ['saved' => true];
}

function record_digital_delivery(int $paymentId, array $item, ?array $delivery, string $email, string $mode): void
{
    if (!$delivery) return;
    query('INSERT INTO digital_deliveries (payment_id,mode,email,title,product_url,message) VALUES (?,?,?,?,?,?)',
        [$paymentId, $mode, $email, $item['title'], $delivery['product_url'], $delivery['message']]);
}

function checkout_delivery(int $itemId, array $input): array
{
    $product = delivery_installed()
        ? query('SELECT product_url,message FROM digital_delivery_products WHERE item_id=?', [$itemId])->fetch() : false;
    if (!$product) return [null, ''];
    $config = delivery_mail_config();
    if (!$config) fail(503, 'DELIVERY_UNAVAILABLE', 'Pengiriman produk via email belum siap.');
    $email = strtolower(field_email($input, 'email', true));
    if (!empty($config['test_recipient']) && strtolower($config['test_recipient']) !== $email) {
        fail(503, 'DELIVERY_TEST_MODE', 'Checkout produk digital sedang dalam tahap pengujian.');
    }
    return [$product, $email];
}

function create_manual_delivery(): array
{
    $input = payload();
    $id = field_int($input, 'item_id', 'Produk', 1, PHP_INT_MAX);
    $key = field_text($input, 'request_key', 'Kode permintaan', 64, true);
    if (!preg_match('/^[a-f0-9]{32,64}$/D', $key)) invalid('Kode permintaan tidak valid.');
    rate_limit_login('manual-checkout', 'purchase');
    return transaction(function () use ($id, $input, $key) {
        $item = query("SELECT * FROM items WHERE id=? AND status='published' AND category='digital'
            AND order_mode='qris' AND NOT hide_price FOR UPDATE", [$id])->fetch();
        if (!$item || !$item['qris_media_id']) fail(404, 'NOT_FOUND', 'QRIS manual belum tersedia.');
        [$delivery, $email] = checkout_delivery($id, $input);
        if (!$delivery) fail(404, 'NOT_FOUND', 'Checkout digital belum tersedia.');
        $existing = query('SELECT p.reference,p.amount,p.item_id,d.email,d.mode FROM gateway_payments p
            LEFT JOIN digital_deliveries d ON d.payment_id=p.id WHERE p.request_key=?', [$key])->fetch();
        if ($existing && ((int) $existing['item_id'] !== $id || $existing['email'] !== $email || $existing['mode'] !== 'manual')) {
            fail(409, 'CONFLICT', 'Kode checkout sudah digunakan.');
        }
        $amount = (int) ($item['discount_price'] ?? $item['price']);
        if ($amount < 1) invalid('Harga produk belum tersedia.');
        $reference = $existing['reference'] ?? 'PF-' . bin2hex(random_bytes(16));
        if (!$existing) {
            query("INSERT INTO gateway_payments (item_id,request_key,reference,access_key,amount,status) VALUES (?,?,?,?,?,'pending')",
                [$id, $key, $reference, bin2hex(random_bytes(32)), $amount]);
            record_digital_delivery((int) db()->lastInsertId(), $item, $delivery, $email, 'manual');
        }
        return ['reference' => $reference, 'amount' => (int) ($existing['amount'] ?? $amount)];
    });
}

function send_digital_delivery(int $id): void
{
    $config = delivery_mail_config();
    $claim = query("UPDATE digital_deliveries d JOIN gateway_payments p ON p.id=d.payment_id
        SET d.status='sending' WHERE d.payment_id=? AND p.status='paid' AND d.status IN ('pending','failed')", [$id]);
    if (!$claim->rowCount()) return;
    $sent = false;
    try {
        if (!$config) return;
        $row = query('SELECT d.*,p.reference FROM digital_deliveries d JOIN gateway_payments p ON p.id=d.payment_id WHERE p.id=?', [$id])->fetch();
        if (!empty($config['test_recipient']) && strtolower($config['test_recipient']) !== strtolower($row['email'])) return;
        $body = ($row['message'] ?: 'Terima kasih. Pembayaran Anda sudah terverifikasi.') . "\n\n"
            . $row['title'] . "\nReferensi: " . $row['reference'] . "\nLink produk: " . $row['product_url'];
        $curl = curl_init('https://api.resend.com/emails');
        curl_setopt_array($curl, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10,
            CURLOPT_FOLLOWLOCATION => false, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
            CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $config['api_key'], 'Content-Type: application/json',
                'Idempotency-Key: portfolio-delivery-' . $row['reference']],
            CURLOPT_POSTFIELDS => json_encode(['from' => $config['from'], 'to' => [$row['email']],
                'subject' => 'Produk digital Anda · ' . $row['reference'], 'text' => $body], JSON_THROW_ON_ERROR)]);
        $response = curl_exec($curl);
        $code = curl_getinfo($curl, CURLINFO_HTTP_CODE);
        $sent = $code >= 200 && $code < 300 && !empty(json_decode((string) $response, true)['id']);
    } catch (Throwable) {
        error_log('Digital delivery failed for payment ' . $id);
    } finally {
        query('UPDATE digital_deliveries SET status=? WHERE payment_id=?', [$sent ? 'sent' : 'failed', $id]);
    }
}

function verify_digital_delivery(array $admin): array
{
    $input = payload();
    $id = field_int($input, 'payment_id', 'Pembayaran', 1, PHP_INT_MAX);
    transaction(function () use ($admin, $id) {
        $row = query('SELECT p.status,d.mode FROM gateway_payments p JOIN digital_deliveries d ON d.payment_id=p.id
            WHERE p.id=? FOR UPDATE', [$id])->fetch();
        if (!$row) fail(404, 'NOT_FOUND', 'Pesanan digital tidak ditemukan.');
        if ($row['status'] === 'paid') return;
        if ($row['mode'] !== 'manual' || $row['status'] !== 'pending') invalid('Pembayaran ini belum dapat diverifikasi manual.');
        query("UPDATE gateway_payments SET status='paid' WHERE id=?", [$id]);
        audit($admin, 'verify', 'payments', 'Pembayaran QRIS manual diverifikasi');
    });
    send_digital_delivery($id);
    return ['email_status' => query('SELECT status FROM digital_deliveries WHERE payment_id=?', [$id])->fetchColumn()];
}
