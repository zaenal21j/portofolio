<?php
declare(strict_types=1);

// Simpan salinan di luar document root dengan nama portfolio-config.php.
return [
    'dsn' => 'mysql:host=localhost;dbname=CPANELUSER_portofolio;charset=utf8mb4',
    'db_user' => 'CPANELUSER_portofolio',
    'db_password' => '',
    'delivery_mail' => ['from' => '', 'api_key' => ''],
    'demo_mail_from' => '', // Alamat pengirim yang disetujui oleh server mail hosting.
    'storage_dir' => '/home/CPANELUSER/portfolio-storage',
    'google_login' => [
        'client_id' => '',
        'client_secret' => '',
        'redirect_uri' => 'https://premiumweb.my.id/api/auth/google/callback',
    ],
    'secure_cookies' => true,
    // Salin hash SHA-256 token acak untuk instalasi pertama tanpa Terminal.
    'setup_token_hash' => '',
    // Kunci acak privat minimal 32 karakter untuk enkripsi kredensial pembayaran.
    'payment_encryption_key' => '',
];
