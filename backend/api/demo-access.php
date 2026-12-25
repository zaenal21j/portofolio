<?php
declare(strict_types=1);

function demo_accounts(array $item): array
{
    $accounts = is_string($item['demo_accounts'] ?? null)
        ? json_decode($item['demo_accounts'], true, 32, JSON_THROW_ON_ERROR) : ($item['demo_accounts'] ?? []);
    if (!empty($item['demo_username']) || !empty($item['demo_password'])) {
        array_unshift($accounts, ['label' => '', 'username' => $item['demo_username'], 'password' => $item['demo_password']]);
    }
    return $accounts;
}

function demo_mail_ready(): bool
{
    $from = portfolio_config()['demo_mail_from'] ?? '';
    return is_string($from) && filter_var($from, FILTER_VALIDATE_EMAIL) !== false && is_callable('mail');
}

function request_demo_access(): array
{
    $input = payload();
    $id = field_int($input, 'item_id', 'Proyek', 1, PHP_INT_MAX);
    $email = strtolower(field_email($input, 'email', true));
    $row = query("SELECT * FROM items WHERE id=? AND status='published' AND demo_access='email' AND demo_url<>''", [$id])->fetch();
    $accounts = $row ? demo_accounts($row) : [];
    if (!$accounts) fail(404, 'NOT_FOUND', 'Akun demo tidak tersedia.');
    rate_limit_login('demo-access', 'demo');
    $from = portfolio_config()['demo_mail_from'] ?? '';
    if (!demo_mail_ready()) {
        fail(503, 'DEMO_MAIL_UNAVAILABLE', 'Pengiriman email demo belum tersedia.');
    }

    $requestId = transaction(function () use ($row, $id, $email) {
        query('SELECT id FROM settings WHERE id=1 FOR UPDATE');
        if ((int) query('SELECT COUNT(*) FROM demo_requests WHERE email=? AND created_at >= NOW() - INTERVAL 1 HOUR', [$email])->fetchColumn() >= 3) {
            fail(429, 'RATE_LIMIT', 'Batas pengiriman email tercapai. Coba lagi nanti.');
        }
        query('INSERT INTO demo_requests (item_id, project_title, email) VALUES (?,?,?)', [$id, $row['title'], $email]);
        return (int) db()->lastInsertId();
    });

    $english = ($input['language'] ?? '') === 'en';
    $title = $english ? (read_english($row)->title ?? $row['title']) : $row['title'];
    $body = ($english ? "Demo access: " : "Akses demo: ") . $title . "\r\n" . $row['demo_url'] . "\r\n";
    foreach ($accounts as $index => $account) {
        $label = $account['label'] ?: ($english ? 'Account ' : 'Akun ') . ($index + 1);
        $body .= "\r\n" . $label . "\r\nUsername: " . $account['username'] . "\r\nPassword: " . $account['password'] . "\r\n";
    }

    $sent = false;
    try {
        $sent = mail($email, $english ? 'Portfolio demo access' : 'Akses demo portofolio', $body, [
            'From' => $from, 'Content-Type' => 'text/plain; charset=UTF-8',
        ]);
    } finally {
        query('UPDATE demo_requests SET status=? WHERE id=?', [$sent ? 'sent' : 'failed', $requestId]);
    }
    if (!$sent) fail(502, 'DEMO_MAIL_FAILED', 'Email belum berhasil dikirim.');
    return ['sent' => true];
}
