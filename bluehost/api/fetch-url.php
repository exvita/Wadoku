<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method Not Allowed'], JSON_UNESCAPED_UNICODE);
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

function validateSafeUrl(string $rawUrl): array {
    $parts = parse_url($rawUrl);
    if (!is_array($parts) || empty($parts['scheme']) || empty($parts['host'])) {
        throw new RuntimeException('网址格式不正确，请输入完整的 http:// 或 https:// 链接。');
    }
    $scheme = strtolower($parts['scheme']);
    if ($scheme !== 'http' && $scheme !== 'https') {
        throw new RuntimeException('仅支持抓取 http 或 https 网页链接。');
    }
    $host = strtolower($parts['host']);
    if ($host === 'localhost' || str_ends_with($host, '.local') || str_ends_with($host, '.internal')) {
        throw new RuntimeException('不允许访问本地或内网地址。');
    }

    if (filter_var($host, FILTER_VALIDATE_IP)) {
        if (isPrivateOrReservedIp($host)) {
            throw new RuntimeException('不允许访问私有或保留 IP 地址。');
        }
        return ['url' => $rawUrl, 'host' => $host, 'ips' => [$host]];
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
        throw new RuntimeException('无法解析目标域名，请检查网址是否正确。');
    }
    foreach ($ips as $ip) {
        if (isPrivateOrReservedIp($ip)) {
            throw new RuntimeException('目标域名解析到受限地址，已拒绝抓取。');
        }
    }
    return ['url' => $rawUrl, 'host' => $host, 'ips' => $ips];
}

function resolveRelativeUrl(string $baseUrl, string $location): string {
    if (preg_match('#^https?://#i', $location)) {
        return $location;
    }
    $parts = parse_url($baseUrl);
    $scheme = $parts['scheme'] ?? 'https';
    $host = $parts['host'] ?? '';
    $port = isset($parts['port']) ? ':' . $parts['port'] : '';
    if (str_starts_with($location, '//')) {
        return $scheme . ':' . $location;
    }
    if (str_starts_with($location, '/')) {
        return $scheme . '://' . $host . $port . $location;
    }
    $path = $parts['path'] ?? '/';
    $dir = rtrim(substr($path, 0, (int)strrpos($path, '/')), '/');
    return $scheme . '://' . $host . $port . $dir . '/' . $location;
}

function htmlToReadable(string $html): array {
    $title = '';
    if (preg_match('/<title[^>]*>([\s\S]*?)<\/title>/i', $html, $m)) {
        $title = html_entity_decode(trim(preg_replace('/\s+/', ' ', $m[1]) ?? ''), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    }

    $body = $html;
    if (preg_match('/<article[^>]*>([\s\S]*?)<\/article>/i', $html, $am)) {
        $body = $am[1];
    } elseif (preg_match('/<main[^>]*>([\s\S]*?)<\/main>/i', $html, $mm)) {
        $body = $mm[1];
    }

    $body = preg_replace('/<(script|style|noscript|svg|header|footer|nav|aside|figure|figcaption|form|button)[^>]*>[\s\S]*?<\/\1>/i', "\n", $body) ?? $body;
    $body = preg_replace('/<rt[^>]*>[\s\S]*?<\/rt>/i', '', $body) ?? $body;
    $body = preg_replace('/<rp[^>]*>[\s\S]*?<\/rp>/i', '', $body) ?? $body;
    $body = preg_replace('/<\/(p|div|li|h[1-6]|tr|section|br)>/i', "\n", $body) ?? $body;
    $body = preg_replace('/<br\s*\/?>/i', "\n", $body) ?? $body;
    $body = strip_tags($body);
    $body = html_entity_decode($body, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $body = str_replace("\r", '', $body);

    $stopMarkers = [
        '/^あわせて読みたい/u',
        '/^関連記事/u',
        '/^この記事をシェア/u',
        '/^リコメンドタグ/u',
        '/^購読のお申し込み/u',
        '/^SNSに登録すると/u',
        '/^LINE NEWSやX/u',
        '/^おすすめ記事/u',
        '/^アクセスランキング/u',
        '/^サイトトップへ$/u',
        '/^記事一覧へ$/u',
    ];
    $noisePatterns = [
        '/＝[^。]*?(朝日新聞社|毎日新聞|読売新聞|産経新聞|日経新聞|共同通信|時事通信|撮影|提供)\s*$/u',
        '/^(申し込む|お試しを申し込む|サンプル紙面|デジタル版の紹介|月額（税込み）|LINE NEWS|Xをフォローする|シェアする|ログイン|会員登録|トップへ)$/u',
        '/^\d{4}[.\/年]\d{1,2}[.\/月]\d{1,2}日?$/u',
        '/^[\d,]+円$/u',
        '/（[^）]*新聞\s*\d{4}年\d{1,2}月\d{1,2}日付）$/u',
    ];

    $lines = [];
    foreach (explode("\n", $body) as $line) {
        $clean = trim(preg_replace('/[ \t]+/', ' ', $line) ?? '');
        if (mb_strlen($clean, 'UTF-8') < 2) {
            continue;
        }
        if (count($lines) >= 3) {
            $shouldStop = false;
            foreach ($stopMarkers as $re) {
                if (preg_match($re, $clean) === 1) {
                    $shouldStop = true;
                    break;
                }
            }
            if ($shouldStop) {
                break;
            }
        }
        $isNoise = false;
        foreach ($noisePatterns as $re) {
            if (preg_match($re, $clean) === 1) {
                $isNoise = true;
                break;
            }
        }
        if ($isNoise) {
            continue;
        }
        if (!empty($lines) && $lines[count($lines) - 1] === $clean) {
            continue;
        }
        $lines[] = $clean;
    }

    return [
        'title' => $title,
        'text' => mb_substr(implode("\n\n", $lines), 0, 18000, 'UTF-8'),
    ];
}

$rawBody = file_get_contents('php://input');
$input = json_decode($rawBody ?: '{}', true);
$rawUrl = trim((string)($input['url'] ?? ''));

if ($rawUrl === '') {
    respondJson(400, ['error' => '请先输入网页链接。']);
}

try {
    $currentUrl = $rawUrl;
    $body = '';
    $httpCode = 0;
    $contentType = '';

    for ($hop = 0; $hop < 4; $hop++) {
        $validated = validateSafeUrl($currentUrl);
        $location = '';

        $ch = curl_init($validated['url']);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_TIMEOUT => 12,
            CURLOPT_CONNECTTIMEOUT => 6,
            CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; WadokuLabReader/1.0)',
            CURLOPT_HTTPHEADER => ['Accept: text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8'],
            CURLOPT_HEADERFUNCTION => function ($ch, string $headerLine) use (&$location, &$contentType): int {
                $len = strlen($headerLine);
                $lower = strtolower($headerLine);
                if (str_starts_with($lower, 'location:')) {
                    $location = trim(substr($headerLine, 9));
                } elseif (str_starts_with($lower, 'content-type:')) {
                    $contentType = strtolower(trim(substr($headerLine, 13)));
                }
                return $len;
            },
        ]);

        $response = curl_exec($ch);
        $curlErr = curl_error($ch);
        $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($response === false) {
            throw new RuntimeException('抓取网页失败：' . $curlErr);
        }
        if (strlen((string)$response) > 1500000) {
            respondJson(413, ['error' => '网页体积过大，请直接复制正文粘贴。']);
        }

        if ($httpCode >= 300 && $httpCode < 400 && $location !== '') {
            $currentUrl = resolveRelativeUrl($currentUrl, $location);
            continue;
        }
        $body = (string)$response;
        break;
    }

    if ($httpCode < 200 || $httpCode >= 300) {
        respondJson(502, ['error' => "网页返回异常状态（{$httpCode}），建议直接复制正文粘贴。"]);
    }

    if (str_contains($contentType, 'text/plain')) {
        respondJson(200, [
            'title' => (string)(parse_url($currentUrl, PHP_URL_HOST) ?? ''),
            'text' => mb_substr($body, 0, 18000, 'UTF-8'),
        ]);
    }

    $parsed = htmlToReadable($body);
    if (mb_strlen($parsed['text'], 'UTF-8') < 30) {
        respondJson(422, ['error' => '该网页正文依赖前端动态渲染，未提取到足够文字，请直接复制正文粘贴。']);
    }

    respondJson(200, $parsed);
} catch (Throwable $e) {
    respondJson(400, ['error' => $e->getMessage()]);
}
