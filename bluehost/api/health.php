<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function loadWadokuConfig(): array {
    $configFile = __DIR__ . '/config.php';
    if (is_file($configFile)) {
        $data = require $configFile;
        if (is_array($data)) {
            return $data;
        }
    }
    return [
        'AI_PROVIDER' => getenv('AI_PROVIDER') ?: 'gemini',
        'GEMINI_API_KEY' => getenv('GEMINI_API_KEY') ?: '',
        'GEMINI_MODEL' => getenv('GEMINI_MODEL') ?: 'gemini-helium',
        'OPENAI_COMPAT_BASE_URL' => getenv('OPENAI_COMPAT_BASE_URL') ?: '',
        'OPENAI_COMPAT_API_KEY' => getenv('OPENAI_COMPAT_API_KEY') ?: '',
        'OPENAI_COMPAT_MODEL' => getenv('OPENAI_COMPAT_MODEL') ?: '',
        'TIMEOUT_SECONDS' => 120,
    ];
}

function isPlaceholderKey(string $key): bool {
    $trimmed = trim($key);
    return $trimmed === '' || str_contains($trimmed, '在这里填入') || str_starts_with($trimmed, 'MY_');
}

function getProviderMeta(array $cfg): array {
    $provider = strtolower((string)($cfg['AI_PROVIDER'] ?? 'gemini'));
    $hasOpenAi =
        trim((string)($cfg['OPENAI_COMPAT_BASE_URL'] ?? '')) !== '' &&
        !isPlaceholderKey((string)($cfg['OPENAI_COMPAT_API_KEY'] ?? '')) &&
        trim((string)($cfg['OPENAI_COMPAT_MODEL'] ?? '')) !== '';

    if ($provider === 'openai' && $hasOpenAi) {
        return [
            'provider' => 'openai',
            'model' => (string)$cfg['OPENAI_COMPAT_MODEL'],
            'configured' => true,
            'supportsPdf' => false,
        ];
    }

    return [
        'provider' => 'gemini',
        'model' => (string)($cfg['GEMINI_MODEL'] ?? 'gemini-helium'),
        'configured' => !isPlaceholderKey((string)($cfg['GEMINI_API_KEY'] ?? '')),
        'supportsPdf' => true,
    ];
}

$meta = getProviderMeta(loadWadokuConfig());

echo json_encode([
    'ok' => true,
    'provider' => $meta['provider'],
    'model' => $meta['model'],
    'configured' => $meta['configured'],
    'supportsPdf' => $meta['supportsPdf'],
], JSON_UNESCAPED_UNICODE);
