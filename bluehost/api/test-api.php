<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Method Not Allowed'], JSON_UNESCAPED_UNICODE);
    exit;
}

function respondJson(int $status, array $payload): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function isPrivateOrReservedIp(string $ip): bool {
    return filter_var(
        $ip,
        FILTER_VALIDATE_IP,
        FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE
    ) === false;
}

function validateSafeUrl(string $rawUrl): void {
    $parts = parse_url($rawUrl);
    if (!is_array($parts) || empty($parts['scheme']) || empty($parts['host'])) {
        throw new RuntimeException('网址格式不正确，请输入完整的 http:// 或 https:// 链接。');
    }
    $scheme = strtolower($parts['scheme']);
    if ($scheme !== 'http' && $scheme !== 'https') {
        throw new RuntimeException('仅支持 http 或 https 接口地址。');
    }
    $host = strtolower($parts['host']);
    if ($host === 'localhost' || str_ends_with($host, '.local') || str_ends_with($host, '.internal')) {
        throw new RuntimeException('不允许访问本地或内网地址。');
    }

    if (filter_var($host, FILTER_VALIDATE_IP)) {
        if (isPrivateOrReservedIp($host)) {
            throw new RuntimeException('不允许访问私有或保留 IP 地址。');
        }
        return;
    }

    $ips = [];
    $recordsV4 = @dns_get_record($host, DNS_A);
    if (is_array($recordsV4)) {
        foreach ($recordsV4 as $r) {
            if (!empty($r['ip'])) {
                $ips[] = $r['ip'];
            }
        }
    }
    $recordsV6 = @dns_get_record($host, DNS_AAAA);
    if (is_array($recordsV6)) {
        foreach ($recordsV6 as $r) {
            if (!empty($r['ipv6'])) {
                $ips[] = $r['ipv6'];
            }
        }
    }
    if (empty($ips)) {
        $fallback = gethostbyname($host);
        if ($fallback !== $host) {
            $ips[] = $fallback;
        }
    }
    if (empty($ips)) {
        throw new RuntimeException('无法解析接口域名，请检查 Base URL 是否正确。');
    }
    foreach ($ips as $ip) {
        if (isPrivateOrReservedIp($ip)) {
            throw new RuntimeException('目标域名解析到受限地址，已拒绝请求。');
        }
    }
}

function buildProviderEndpoint(string $proto, string $base): string {
    $clean = rtrim($base, '/');
    if ($proto === 'openai') {
        return str_ends_with($clean, '/chat/completions') ? $clean : $clean . '/chat/completions';
    }
    if ($proto === 'anthropic') {
        if (str_ends_with($clean, '/messages')) {
            return $clean;
        }
        if (str_ends_with($clean, '/v1')) {
            return $clean . '/messages';
        }
        return $clean . '/v1/messages';
    }
    return str_ends_with($clean, '/interactions') ? $clean : $clean . '/interactions';
}

$rawBody = file_get_contents('php://input');
$input = json_decode($rawBody ?: '{}', true);
if (!is_array($input) || !is_array($input['customApi'] ?? null)) {
    respondJson(400, ['ok' => false, 'error' => '请提供有效的 API 接口配置。']);
}

$api = $input['customApi'];
$proto = strtolower(trim((string)($api['proto'] ?? '')));
$base = mb_substr(rtrim(trim((string)($api['base'] ?? '')), '/'), 0, 400, 'UTF-8');
$model = mb_substr(trim((string)($api['model'] ?? '')), 0, 120, 'UTF-8');
$key = mb_substr(trim((string)($api['key'] ?? '')), 0, 400, 'UTF-8');

if (!in_array($proto, ['openai', 'gemini', 'anthropic'], true)) {
    respondJson(400, ['ok' => false, 'error' => '不支持的接口协议类型，请选择 OpenAI 兼容、Gemini 或 Anthropic。']);
}
if ($base === '') {
    respondJson(400, ['ok' => false, 'error' => '请先填写接口 Base URL。']);
}
if ($model === '') {
    respondJson(400, ['ok' => false, 'error' => '请先填写模型名称（Model ID）。']);
}
if ($key === '') {
    respondJson(400, ['ok' => false, 'error' => '请先填写 API Key。']);
}

try {
    validateSafeUrl($base);
} catch (Throwable $e) {
    respondJson(400, ['ok' => false, 'error' => $e->getMessage()]);
}

$endpoint = buildProviderEndpoint($proto, $base);
$headers = ['Content-Type: application/json'];
$payloadArr = [];

if ($proto === 'openai') {
    $headers[] = 'Authorization: Bearer ' . $key;
    $payloadArr = [
        'model' => $model,
        'max_tokens' => 32,
        'messages' => [
            ['role' => 'system', 'content' => 'Reply with OK only.'],
            ['role' => 'user', 'content' => 'Ping'],
        ],
    ];
    $host = strtolower((string)(parse_url($base, PHP_URL_HOST) ?? ''));
    if ($host === 'kado.so' || str_ends_with($host, '.kado.so')) {
        $payloadArr['safety_identifier'] = 'wadoku_' . substr(hash('sha256', 'wadoku-lab:' . $key), 0, 48);
    }
} elseif ($proto === 'anthropic') {
    $headers[] = 'x-api-key: ' . $key;
    $headers[] = 'anthropic-version: 2023-06-01';
    $payloadArr = [
        'model' => $model,
        'max_tokens' => 32,
        'system' => 'Reply with OK only.',
        'messages' => [
            ['role' => 'user', 'content' => 'Ping'],
        ],
    ];
} else {
    $headers[] = 'x-goog-api-key: ' . $key;
    $headers[] = 'User-Agent: wadoku-lab-php';
    $payloadArr = [
        'model' => $model,
        'system_instruction' => 'Reply with OK only.',
        'input' => [
            ['type' => 'text', 'text' => 'Ping'],
        ],
        'store' => false,
    ];
}

$startedAt = microtime(true);
$ch = curl_init($endpoint);
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FOLLOWLOCATION => false,
    CURLOPT_TIMEOUT => 25,
    CURLOPT_CONNECTTIMEOUT => 10,
    CURLOPT_HTTPHEADER => $headers,
    CURLOPT_POSTFIELDS => json_encode($payloadArr, JSON_UNESCAPED_UNICODE),
]);

$resp = curl_exec($ch);
$curlErr = curl_error($ch);
$httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

if ($resp === false) {
    respondJson(500, ['ok' => false, 'error' => '连接上游接口失败：' . $curlErr]);
}
if ($httpCode >= 300 && $httpCode < 400) {
    respondJson(400, ['ok' => false, 'error' => '目标接口返回了重定向响应，请直接填写最终的 API Base URL。']);
}

$json = json_decode((string)$resp, true);
if ($httpCode < 200 || $httpCode >= 300) {
    $errMsg = '';
    if (is_array($json)) {
        if (isset($json['error']['message']) && is_string($json['error']['message'])) {
            $errMsg = $json['error']['message'];
        } elseif (isset($json['error']) && is_string($json['error'])) {
            $errMsg = $json['error'];
        } elseif (isset($json['message']) && is_string($json['message'])) {
            $errMsg = $json['message'];
        }
    }
    if ($errMsg === '') {
        $errMsg = "上游接口返回 HTTP {$httpCode}";
    }

    $status = 500;
    if (preg_match('/API_KEY_INVALID|PERMISSION_DENIED|401|403/i', $errMsg) || $httpCode === 401 || $httpCode === 403) {
        $status = 403;
        $errMsg = 'API Key 无效或权限不足，请核对后重试。';
    } elseif (preg_match('/RESOURCE_EXHAUSTED|429/i', $errMsg) || $httpCode === 429) {
        $status = 429;
        $errMsg = '请求过于频繁或配额已达上限，请稍后再试。';
    }
    respondJson($status, ['ok' => false, 'error' => $errMsg]);
}

$elapsed = round(microtime(true) - $startedAt, 2);
respondJson(200, ['ok' => true, 'elapsed' => $elapsed]);
