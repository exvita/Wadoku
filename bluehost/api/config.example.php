<?php
// 请将本文件复制一份命名为 config.php（与本文件放在同一个 api/ 目录下），
// 然后填入你自己的 API 密钥。config.php 已被 .htaccess 禁止浏览器直接访问。

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === basename(__FILE__)) {
    http_response_code(403);
    exit('Forbidden');
}

return [
    // 选择默认引擎：'gemini'（推荐，支持文本与 PDF）或 'openai'（兼容 DeepSeek/智谱/通义千问/OpenRouter 等）
    'AI_PROVIDER' => 'gemini',

    // ===== 方案 A：Google Gemini 配置 =====
    'GEMINI_API_KEY' => '在这里填入你的_GEMINI_API_KEY',
    'GEMINI_MODEL' => 'gemini-helium',

    // ===== 方案 B：OpenAI 兼容接口配置（AI_PROVIDER 改为 'openai' 时生效）=====
    'OPENAI_COMPAT_BASE_URL' => 'https://api.deepseek.com/v1',
    'OPENAI_COMPAT_API_KEY' => '',
    'OPENAI_COMPAT_MODEL' => 'deepseek-chat',

    // 请求超时时间（秒）
    'TIMEOUT_SECONDS' => 120,
];
