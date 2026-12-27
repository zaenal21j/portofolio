<?php
declare(strict_types=1);

function github_repository_metadata(): array
{
    $input = payload();
    $repository = field_text($input, 'repository', 'Repositori GitHub', 250, true);
    if (!preg_match('~^(?:https://github\.com/)?([a-z0-9-]{1,39})/([a-z0-9_.-]{1,100})/?$~iD', $repository, $parts)
        || in_array($parts[2], ['.', '..'], true)) {
        invalid('Masukkan URL repositori GitHub atau nama pemilik/repositori.');
    }
    $token = field_text($input, 'token', 'Token GitHub', 512);
    if ($token !== '' && !preg_match('/^[a-zA-Z0-9_]+$/D', $token)) invalid('Format token GitHub tidak valid.');
    if (!is_callable('curl_init')) fail(503, 'GITHUB_UNAVAILABLE', 'Ekstensi PHP cURL diperlukan.');
    rate_limit_login('github-import', 'import');

    $path = '/repos/' . rawurlencode($parts[1]) . '/' . rawurlencode($parts[2]);
    $repo = github_metadata_request($path, $token);
    $languages = github_metadata_request($path . '/languages', $token);
    arsort($languages, SORT_NUMERIC);
    $names = array_slice(array_filter(array_keys($languages), 'is_string'), 0, 15);
    return [
        'title' => mb_substr((string) ($repo['name'] ?? $parts[2]), 0, 150),
        'description' => mb_substr((string) ($repo['description'] ?? ''), 0, 2500),
        'technologies' => implode("\n", array_map(fn ($name) => mb_substr($name, 0, 80), $names)),
        'private' => ($repo['private'] ?? false) === true,
    ];
}

function github_metadata_request(string $path, string $token): array
{
    $headers = ['Accept: application/vnd.github+json', 'X-GitHub-Api-Version: 2022-11-28'];
    if ($token !== '') $headers[] = 'Authorization: Bearer ' . $token;
    $request = curl_init('https://api.github.com' . $path);
    curl_setopt_array($request, [
        CURLOPT_USERAGENT => 'Premiumweb-Portfolio',
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_TIMEOUT => 8,
    ]);
    $response = curl_exec($request);
    $status = curl_getinfo($request, CURLINFO_RESPONSE_CODE);
    if ($status === 404) fail(404, 'GITHUB_REPO', 'Repositori tidak ditemukan atau token belum memiliki akses.');
    if (in_array($status, [401, 403, 429], true)) {
        fail(422, 'GITHUB_ACCESS', 'GitHub menolak akses. Periksa token, izin repositori, dan batas permintaan.');
    }
    $data = is_string($response) && $status === 200 ? json_decode($response, true) : null;
    if (!is_array($data)) fail(502, 'GITHUB_RESPONSE', 'Data repositori belum dapat dibaca dari GitHub.');
    return $data;
}
