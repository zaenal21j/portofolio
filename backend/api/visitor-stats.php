<?php
declare(strict_types=1);

function enable_visitor_stats(): array
{
    try {
        db()->exec(<<<'SQL'
CREATE TABLE IF NOT EXISTS visitor_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  visited_at DATETIME NOT NULL,
  ip VARBINARY(16) NOT NULL,
  country CHAR(2) DEFAULT NULL,
  device VARCHAR(12) NOT NULL,
  browser VARCHAR(20) NOT NULL,
  source_host VARCHAR(253) NOT NULL DEFAULT '',
  INDEX visitor_time (visited_at, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
SQL);
    } catch (PDOException $error) {
        if (in_array($error->errorInfo[1] ?? null, [1044, 1142], true)) {
            fail(403, 'VISITORS_PERMISSION', 'User MySQL memerlukan izin CREATE. Impor 008-visitor-stats.sql lewat phpMyAdmin cPanel.');
        }
        throw $error;
    }
    return ['enabled' => true];
}

function record_visitor(): void
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    if (!filter_var($ip, FILTER_VALIDATE_IP)) return;

    $agent = substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 700);
    if ($agent === '' || preg_match('/bot|crawler|spider|headless|preview/i', $agent)) return;

    $device = match (true) {
        (bool) preg_match('/ipad|tablet|android(?!.*mobile)/i', $agent) => 'Tablet',
        (bool) preg_match('/mobile|iphone|ipod|android/i', $agent) => 'Ponsel',
        (bool) preg_match('/windows|macintosh|linux|cros/i', $agent) => 'Desktop',
        default => 'Lainnya',
    };
    $browser = match (true) {
        (bool) preg_match('/Edg(?:A|iOS)?\//i', $agent) => 'Edge',
        (bool) preg_match('/OPR\/|Opera|OPiOS/i', $agent) => 'Opera',
        (bool) preg_match('/Firefox|FxiOS/i', $agent) => 'Firefox',
        (bool) preg_match('/Chrome|CriOS/i', $agent) => 'Chrome',
        str_contains($agent, 'Safari/') => 'Safari',
        default => 'Lainnya',
    };
    $country = strtoupper($_SERVER['GEOIP_COUNTRY_CODE'] ?? $_SERVER['MM_COUNTRY_CODE'] ?? '');
    if ($country === '' && is_callable('geoip_country_code_by_name')) {
        $country = (string) @geoip_country_code_by_name($ip);
    }
    if (!preg_match('/^[A-Z]{2}$/D', $country) || $country === 'XX') $country = null;
    $host = strtolower((string) parse_url(substr($_SERVER['HTTP_REFERER'] ?? '', 0, 2048), PHP_URL_HOST));
    if ($host === strtolower($_SERVER['HTTP_HOST'] ?? '') || !filter_var($host, FILTER_VALIDATE_DOMAIN, FILTER_FLAG_HOSTNAME)) {
        $host = '';
    }

    try {
        query('INSERT INTO visitor_events (visited_at,ip,country,device,browser,source_host)
            VALUES (UTC_TIMESTAMP(),?,?,?,?,?)', [inet_pton($ip), $country, $device, $browser, $host]);
        if (random_int(1, 200) === 1) {
            query('DELETE FROM visitor_events WHERE visited_at < UTC_TIMESTAMP() - INTERVAL 90 DAY LIMIT 1000');
        }
    } catch (PDOException $error) {
        if (($error->errorInfo[1] ?? null) !== 1146) error_log('Visitor stats could not be recorded.');
    }
}

function visitor_stats(): array
{
    $zone = new DateTimeZone('Asia/Jakarta');
    $today = new DateTimeImmutable('today', $zone);
    $dates = [];
    foreach (['from' => $today->modify('-6 days'), 'to' => $today] as $key => $default) {
        $value = $_GET[$key] ?? $default->format('Y-m-d');
        $date = is_string($value) ? DateTimeImmutable::createFromFormat('!Y-m-d', $value, $zone) : false;
        if (!$date || $date->format('Y-m-d') !== $value) invalid('Gunakan tanggal yang valid.');
        $dates[$key] = $date;
    }
    if ($dates['from'] > $dates['to'] || $dates['from']->diff($dates['to'])->days >= 90) {
        invalid('Pilih rentang tanggal hingga 90 hari.');
    }

    $utc = new DateTimeZone('UTC');
    $params = [$dates['from']->setTimezone($utc)->format('Y-m-d H:i:s'),
        $dates['to']->modify('+1 day')->setTimezone($utc)->format('Y-m-d H:i:s')];
    $page = isset($_GET['page']) ? field_int($_GET, 'page', 'Halaman', 1, 100000) : 1;
    $offset = ($page - 1) * 30;
    $range = ' FROM visitor_events WHERE visited_at >= ? AND visited_at < ?
        AND visited_at >= UTC_TIMESTAMP() - INTERVAL 90 DAY';
    try {
        $totals = query('SELECT COUNT(*) AS visits, COUNT(DISTINCT ip) AS unique_ips' . $range, $params)->fetch();
        $countries = query('SELECT country AS label, COUNT(*) AS total' . $range . ' GROUP BY country ORDER BY total DESC LIMIT 10', $params)->fetchAll();
        $devices = query('SELECT device AS label, COUNT(*) AS total' . $range . ' GROUP BY device ORDER BY total DESC', $params)->fetchAll();
        $rows = query('SELECT id, visited_at, INET6_NTOA(ip) AS ip, country, device, browser, source_host' . $range
            . ' ORDER BY visited_at DESC, id DESC LIMIT 30 OFFSET ' . $offset, $params)->fetchAll();
    } catch (PDOException $error) {
        if (($error->errorInfo[1] ?? null) !== 1146) throw $error;
        fail(503, 'VISITORS_SCHEMA', 'Terapkan migrasi 008-visitor-stats.sql untuk mulai mencatat kunjungan.');
    }
    return ['totals' => $totals, 'countries' => $countries, 'devices' => $devices, 'rows' => $rows];
}
