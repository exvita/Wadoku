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

function extractJsonObject(string $raw): array {
    $trimmed = trim($raw);
    $trimmed = preg_replace('/^```(?:json)?\s*/i', '', $trimmed) ?? $trimmed;
    $trimmed = preg_replace('/```\s*$/', '', $trimmed) ?? $trimmed;
    $trimmed = trim($trimmed);

    if (!preg_match('/\{[\s\S]*\}/', $trimmed, $match)) {
        throw new RuntimeException('模型未返回有效的 JSON 结构，请重试或精简输入内容。');
    }
    $decoded = json_decode($match[0], true);
    if (!is_array($decoded)) {
        throw new RuntimeException('解析模型 JSON 输出失败，请重试。');
    }
    return $decoded;
}

function balanceQuizBank(mixed $rawBank): array|stdClass {
    if (!is_array($rawBank)) {
        return new stdClass();
    }
    $bank = $rawBank;
    $targetPool = [];
    $drawTarget = function () use (&$targetPool): int {
        if (empty($targetPool)) {
            $batch = [0, 1, 2, 3];
            shuffle($batch);
            $targetPool = $batch;
        }
        return (int)array_pop($targetPool);
    };

    // Shuffle options for A-E (skip F because its explanation references option numbers (1)-(4))
    foreach (['A', 'B', 'C', 'D', 'E'] as $key) {
        $list = $bank[$key] ?? $bank[strtolower($key)] ?? null;
        if (!is_array($list)) {
            continue;
        }
        $updated = [];
        foreach ($list as $item) {
            if (!is_array($item) || !isset($item['o']) || !is_array($item['o']) || count($item['o']) !== 4) {
                $updated[] = $item;
                continue;
            }
            $opts = array_values($item['o']);
            $ans = isset($item['a']) && is_numeric($item['a']) ? (int)$item['a'] : -1;
            $exp = isset($item['e']) && is_string($item['e']) ? $item['e'] : '';
            if ($ans < 0 || $ans > 3 || preg_match('/[（(][1-4１-４][）)]|选项\s*[1-4]|正解\s*[1-4]/u', $exp)) {
                $updated[] = $item;
                continue;
            }
            $target = $drawTarget();
            if ($target !== $ans) {
                $tmp = $opts[$target];
                $opts[$target] = $opts[$ans];
                $opts[$ans] = $tmp;
            }
            $item['o'] = $opts;
            $item['a'] = $target;
            $updated[] = $item;
        }
        $bank[$key] = $updated;
    }
    return $bank;
}

$SYSTEM_INSTRUCTION = <<<'PROMPT'
你是「和文精读社｜和読ラボ（WadokuLab）」的资深日语精读编辑。请严格按以下规范与 JSON 字段名，将输入的日语材料（文本或 PDF）整理为中日对照精读与 JLPT 双题库 JSON：

语言与注音规则（必须严格遵守）：
- 标题（title）、来源（meta）、导语（intro）、概览卡片（facts）、中文译文（cn）、中文释义（meaning）、例句译文（exCn）、易混对比（compare）、易错补充（pitfalls）、句型用法（usage）、题目解析（e）**必须全部使用简体中文**，不要写成日文！
- title、meta、intro、facts 不要使用 <ruby> 标签，保持纯中文简洁清晰。
- **逐词注音强制要求**：在 jpTitle、paragraphs[].jp、vocab[].word、grammar[].exJp、patterns[].ex、topVocab[].word 这些日文字段中，**所有日语汉字都必须逐词用 <ruby>漢字<rt>平假名</rt></ruby> 标注准确读音**（严禁漏标！严禁把整句话包进同一个 <ruby> 标签！）。
  正确示例：<ruby>地球<rt>ちきゅう</rt></ruby><ruby>温暖化<rt>おんだんか</rt></ruby>でも<ruby>冬<rt>ふゆ</rt></ruby>に<ruby>豪雪<rt>ごうせつ</rt></ruby>、なぜ？
  错误示例：<ruby>地球温暖化でも冬に豪雪、なぜ？<rt>ちきゅう...</rt></ruby> 或 完全不加 <ruby> 标签。

JLPT 题库铁律（非常重要）：
- **严禁出中文阅读理解题、文章主题/大意题、中文题干或中文选项！**
- quizA 与 quizB 的 **A、B、C、D、E、F 六个数组必须全部非空**（严禁留空 []！），每题型 3–5 题（长文章请每题型 3 题，避免被截断），且 A/B 两套题不得重复。
- 题干 q 与 4 个选项 o **必须 100% 是日语 JLPT 等级考试题形式**（只有解析 e 用简体中文）：
  - A（漢字読み・表記）：句子中用 <u>...</u> 标出目标词，选项为 4 个平假名读音或 4 个汉字写法。
  - B（文脈規定 / 词汇填空）：日语句子中留空（　），选出最合适的日语词汇。
  - C（言い換え類義 / 近义替换）：句子中用 <u>...</u> 标出目标词，选出意思最相近的日语表达。
  - D（用法 / 单词正确用法）：题干为「〇〇」の正しい使い方はどれですか。，4 个选项为 4 个完整日语句子。
  - E（文法形式の判断 / 语法填空）：日语句子中留空（　），选出最正确的日语助词或语法。
  - F（文の組み立て / 4选排序★）：日语句子中包含 ＿＿ ＿＿ ★ ＿＿，要求 4 个日语选项排成通顺句子，a 为 ★ 位置的选项下标（0–3）。
- 正确选项下标 a（0/1/2/3）请自然随机分布，不要全选 0。

内容规范：
1. **先去噪、再完整整理（最重要）**：
   - 自动剔除网页抓取或粘贴中混入的非正文噪声：网站名/栏目名/日期/作者署名、图片图注与摄影署名（如「＝〇〇市　朝日新聞社」）、订阅广告与价格表、分享/关注按钮、作者简介卡、「あわせて読みたい / 関連記事 / リコメンドタグ」等相关推荐、页脚版权。
   - **如果输入是一篇完整文章**（即使文中含有多个小标题），必须**保留整篇文章全部正文自然段，按原文顺序完整整理，禁止跳段、删减、截断或拆得支离破碎**！可按文章原有小标题分为连贯的几个章节（01、02、03…）或合并为 1 个完整章节。
   - 仅当输入明显包含多篇独立新闻/文章时，才按篇目分章。
   - 每个 paragraphs[i].jp 必须是完整的原文自然段（不要把一句拆成零碎单行），并且段内所有汉字都要逐词加 <ruby> 假名！
2. 忠实核验原文的数字、人名、地名与事实；原文即使很短，sections 数组也必须至少包含 1 个完整章节（不得留空）。
3. 生词表（vocab）严格「一词一行」，禁止用斜杠合并多个词；每个词标明唯一词性（名词 / 动1他 / 动2自 / 形1 / 副词 / 惯用）与 JLPT 等级（N5 / N4 / N3 / N2 / N1 / 惯用）。
4. 重点词汇与语法详解（grammar）逐条独立拆开，每条必配带逐词 <ruby> 的例句（exJp）、中文译文（exCn）与易混对比（compare）。
5. 每章 pitfalls 提供 1–3 条考试或口语易错补充。
6. 汇总全篇高频句型（patterns，建议 5–10 条）与高频核心词（topVocab，建议 8–14 条）。

必须严格使用以下 JSON 键名（不要改名、不要省略、不要输出 Markdown 代码块）：
{
  "meta": "出处或日期（简体中文）",
  "title": "简体中文主标题（不含ruby）",
  "intro": "2-3句简体中文导语",
  "facts": [["关键数值1", "简体中文说明"], ["关键数值2", "简体中文说明"], ["关键数值3", "简体中文说明"], ["关键数值4", "简体中文说明"]],
  "sections": [
    {
      "id": "sec-1",
      "group": "01｜章节中文短标题",
      "tag": "N3 精读",
      "subMeta": "补充说明（简体中文）",
      "jpTitle": "<ruby>地球<rt>ちきゅう</rt></ruby><ruby>温暖化<rt>おんだんか</rt></ruby>と<ruby>豪雪<rt>ごうせつ</rt></ruby>",
      "cnTitle": "中文标题",
      "paragraphs": [
        { "jp": "<ruby>今年<rt>ことし</rt></ruby>の<ruby>冬<rt>ふゆ</rt></ruby>も<ruby>注意<rt>ちゅうい</rt></ruby>が<ruby>必要<rt>ひつよう</rt></ruby>です。", "cn": "今年冬天也需要注意。" }
      ],
      "vocab": [
        { "word": "<ruby>豪雪<rt>ごうせつ</rt></ruby>", "pos": "名词", "level": "N1", "meaning": "大雪、暴雪" }
      ],
      "grammar": [
        { "level": "N3", "head": "语法或重点词说明（中文）", "exJp": "<ruby>日本<rt>にほん</rt></ruby>は<ruby>特<rt>とく</rt></ruby>に<ruby>起<rt>お</rt></ruby>こりやすいです。", "exCn": "日本尤其容易发生这种情况。", "compare": "易混词/语法中文对比" }
      ],
      "pitfalls": ["易错补充1（简体中文）"]
    }
  ],
  "patterns": [
    { "pat": "〜やすい", "level": "N4", "usage": "容易……", "ex": "<ruby>雪<rt>ゆき</rt></ruby>が<ruby>降<rt>ふ</rt></ruby>りやすい<ruby>地域<rt>ちいき</rt></ruby>" }
  ],
  "topVocab": [
    { "word": "<ruby>記録<rt>きろく</rt></ruby>", "level": "N3", "meaning": "记录；記録を更新する" }
  ],
  "quizA": {
    "A": [{ "q": "<u>豪雪</u>のニュースがよく報じられます。", "o": ["ごうせつ", "こうせつ", "ごうぜつ", "きょうせつ"], "a": 0, "e": "「豪雪」读作ごうせつ，意为大雪。" }],
    "B": [{ "q": "12時間の降雪量が120センチを（　）しました。", "o": ["記憶", "記録", "記念", "記入"], "a": 1, "e": "创下数值记录用「記録する」。" }],
    "C": [{ "q": "一方で、温暖化が<u>進んでいる</u>ともいわれます。", "o": ["止まっている", "進行している", "終わっている", "戻っている"], "a": 1, "e": "「進む」近义表达为「進行する」。" }],
    "D": [{ "q": "「観測」の正しい使い方はどれですか。", "o": ["明日の天気を観測して傘を買った。", "気象庁が台風の進路を観測している。", "部屋の気温を観測してエアコンを消した。", "友だちの顔を観測してあいさつした。"], "a": 1, "e": "「観測」用于气象、天文等专业观测。" }],
    "E": [{ "q": "地球温暖化が（　）いるにもかかわらず、大雪が降る。", "o": ["進んで", "進む", "進み", "進んだ"], "a": 0, "e": "「進んでいる」表示正在持续进展。" }],
    "F": [{ "q": "この現象は ＿＿ ＿＿ ★ ＿＿ 考えられています。", "o": ["によって", "温暖化", "と", "起きる"], "a": 0, "e": "语序：温暖化(1)→によって(0)★→起きる(3)→と(2)（注意下标按实际数组从0计）。" }]
  },
  "quizB": {
    "A": [{ "q": "<u>地域</u>によって雪の量が違います。", "o": ["ちいぎ", "じいき", "ちいき", "じいぎ"], "a": 2, "e": "「地域」读作ちいき。" }],
    "B": [{ "q": "この冬も十分な（　）が必要です。", "o": ["注意", "用意", "合意", "好意"], "a": 0, "e": "需要小心注意用「注意が必要」。" }],
    "C": [{ "q": "短い時間に<u>どっと</u>雪が降ります。", "o": ["少しずつ", "一度にたくさん", "静かに", "たまに"], "a": 1, "e": "「どっと」形容一下子大量涌来/落下。" }],
    "D": [{ "q": "「矛盾」の正しい使い方はどれですか。", "o": ["彼の説明は前の発言と矛盾している。", "今日はとても矛盾な天気ですね。", "朝ごはんに矛盾を食べました。", "駅まで歩いて10分の矛盾があります。"], "a": 0, "e": "「矛盾する」表示前后说法自相矛盾。" }],
    "E": [{ "q": "日本は特に大雪が（　）やすいです。", "o": ["起こる", "起こり", "起きて", "起きた"], "a": 1, "e": "动词ます形去ます接「やすい」。" }],
    "F": [{ "q": "一見 ＿＿ ＿＿ ★ ＿＿ 発表されました。", "o": ["成果が", "研究", "矛盾するような", "現象の"], "a": 1, "e": "按自然日语语序排列，标出 ★ 位置的下标（0-3）。" }]
  }
}
PROMPT;

$QUIZ_ITEM_SCHEMA = [
    'type' => 'object',
    'properties' => [
        'q' => ['type' => 'string'],
        'o' => ['type' => 'array', 'items' => ['type' => 'string']],
        'a' => ['type' => 'integer'],
        'e' => ['type' => 'string'],
    ],
    'required' => ['q', 'o', 'a', 'e'],
];

$QUIZ_BANK_SCHEMA = [
    'type' => 'object',
    'properties' => [
        'A' => ['type' => 'array', 'items' => $QUIZ_ITEM_SCHEMA],
        'B' => ['type' => 'array', 'items' => $QUIZ_ITEM_SCHEMA],
        'C' => ['type' => 'array', 'items' => $QUIZ_ITEM_SCHEMA],
        'D' => ['type' => 'array', 'items' => $QUIZ_ITEM_SCHEMA],
        'E' => ['type' => 'array', 'items' => $QUIZ_ITEM_SCHEMA],
        'F' => ['type' => 'array', 'items' => $QUIZ_ITEM_SCHEMA],
    ],
    'required' => ['A', 'B', 'C', 'D', 'E', 'F'],
];

$WADOKU_SCHEMA = [
    'type' => 'object',
    'properties' => [
        'meta' => ['type' => 'string'],
        'title' => ['type' => 'string'],
        'intro' => ['type' => 'string'],
        'facts' => ['type' => 'array', 'items' => ['type' => 'array', 'items' => ['type' => 'string']]],
        'sections' => [
            'type' => 'array',
            'items' => [
                'type' => 'object',
                'properties' => [
                    'id' => ['type' => 'string'],
                    'group' => ['type' => 'string'],
                    'tag' => ['type' => 'string'],
                    'subMeta' => ['type' => 'string'],
                    'jpTitle' => ['type' => 'string'],
                    'cnTitle' => ['type' => 'string'],
                    'paragraphs' => [
                        'type' => 'array',
                        'items' => [
                            'type' => 'object',
                            'properties' => [
                                'jp' => ['type' => 'string'],
                                'cn' => ['type' => 'string'],
                            ],
                            'required' => ['jp', 'cn'],
                        ],
                    ],
                    'vocab' => [
                        'type' => 'array',
                        'items' => [
                            'type' => 'object',
                            'properties' => [
                                'word' => ['type' => 'string'],
                                'pos' => ['type' => 'string'],
                                'level' => ['type' => 'string'],
                                'meaning' => ['type' => 'string'],
                            ],
                            'required' => ['word', 'pos', 'level', 'meaning'],
                        ],
                    ],
                    'grammar' => [
                        'type' => 'array',
                        'items' => [
                            'type' => 'object',
                            'properties' => [
                                'level' => ['type' => 'string'],
                                'head' => ['type' => 'string'],
                                'exJp' => ['type' => 'string'],
                                'exCn' => ['type' => 'string'],
                                'compare' => ['type' => 'string'],
                            ],
                            'required' => ['level', 'head', 'exJp', 'exCn', 'compare'],
                        ],
                    ],
                    'pitfalls' => ['type' => 'array', 'items' => ['type' => 'string']],
                ],
                'required' => ['id', 'group', 'tag', 'subMeta', 'jpTitle', 'cnTitle', 'paragraphs', 'vocab', 'grammar', 'pitfalls'],
            ],
        ],
        'patterns' => [
            'type' => 'array',
            'items' => [
                'type' => 'object',
                'properties' => [
                    'pat' => ['type' => 'string'],
                    'level' => ['type' => 'string'],
                    'usage' => ['type' => 'string'],
                    'ex' => ['type' => 'string'],
                ],
                'required' => ['pat', 'level', 'usage', 'ex'],
            ],
        ],
        'topVocab' => [
            'type' => 'array',
            'items' => [
                'type' => 'object',
                'properties' => [
                    'word' => ['type' => 'string'],
                    'level' => ['type' => 'string'],
                    'meaning' => ['type' => 'string'],
                ],
                'required' => ['word', 'level', 'meaning'],
            ],
        ],
        'quizA' => $QUIZ_BANK_SCHEMA,
        'quizB' => $QUIZ_BANK_SCHEMA,
    ],
    'required' => ['meta', 'title', 'intro', 'facts', 'sections', 'patterns', 'topVocab', 'quizA', 'quizB'],
];

$rawBody = file_get_contents('php://input');
$input = json_decode($rawBody ?: '{}', true);
if (!is_array($input)) {
    respondJson(400, ['error' => '请求格式不正确。']);
}

$rawText = trim((string)($input['text'] ?? ''));
$customPrompt = mb_substr(trim((string)($input['customPrompt'] ?? '')), 0, 600, 'UTF-8');
$targetLevel = mb_substr(trim((string)($input['targetLevel'] ?? 'N3–N1')), 0, 20, 'UTF-8');
$documentBase64 = trim((string)($input['documentBase64'] ?? ''));
$documentName = mb_substr(trim((string)($input['documentName'] ?? 'document.pdf')), 0, 120, 'UTF-8');

if ($rawText === '' && $documentBase64 === '') {
    respondJson(400, ['error' => '请先导入文本/PDF 或粘贴日语正文。']);
}
if (mb_strlen($rawText, 'UTF-8') > 40000) {
    respondJson(400, ['error' => '输入文本过长（超过 40,000 字符），请分段导入。']);
}
if (strlen($documentBase64) > 16000000) {
    respondJson(413, ['error' => 'PDF 文件过大（建议控制在 10MB 以内）。']);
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

function normalizeCustomApi(mixed $raw): ?array {
    if (!is_array($raw)) {
        return null;
    }
    $proto = strtolower(trim((string)($raw['proto'] ?? '')));
    $name = mb_substr(trim((string)($raw['name'] ?? '自定义接口')), 0, 80, 'UTF-8');
    $base = mb_substr(rtrim(trim((string)($raw['base'] ?? '')), '/'), 0, 400, 'UTF-8');
    $model = mb_substr(trim((string)($raw['model'] ?? '')), 0, 120, 'UTF-8');
    $key = mb_substr(trim((string)($raw['key'] ?? '')), 0, 400, 'UTF-8');

    if (!in_array($proto, ['openai', 'gemini', 'anthropic'], true)) {
        throw new RuntimeException('不支持的接口协议类型，请选择 OpenAI 兼容、Gemini 或 Anthropic。');
    }
    if ($base === '') {
        throw new RuntimeException('请先填写接口 Base URL。');
    }
    if ($model === '') {
        throw new RuntimeException('请先填写模型名称（Model ID）。');
    }
    if ($key === '') {
        throw new RuntimeException('请先填写 API Key。');
    }
    validateSafeUrl($base);

    return [
        'name' => $name !== '' ? $name : '自定义接口',
        'proto' => $proto,
        'base' => $base,
        'model' => $model,
        'key' => $key,
    ];
}

function extractGeminiOutputText(array $json): string {
    if (isset($json['output_text']) && is_string($json['output_text'])) {
        return $json['output_text'];
    }
    if (!empty($json['steps']) && is_array($json['steps'])) {
        $chunks = [];
        foreach ($json['steps'] as $step) {
            if (($step['type'] ?? '') === 'model_output' && !empty($step['content']) && is_array($step['content'])) {
                foreach ($step['content'] as $c) {
                    if (($c['type'] ?? '') === 'text' && isset($c['text'])) {
                        $chunks[] = (string)$c['text'];
                    }
                }
            }
        }
        return implode('', $chunks);
    }
    return '';
}

$cfg = loadWadokuConfig();
$provider = strtolower((string)($cfg['AI_PROVIDER'] ?? 'gemini'));
$timeout = max(30, (int)($cfg['TIMEOUT_SECONDS'] ?? 120));

$customApi = null;
if (isset($input['customApi']) && $input['customApi'] !== null) {
    try {
        $customApi = normalizeCustomApi($input['customApi']);
    } catch (Throwable $e) {
        respondJson(400, ['error' => $e->getMessage()]);
    }
}

$hasOpenAi =
    trim((string)($cfg['OPENAI_COMPAT_BASE_URL'] ?? '')) !== '' &&
    !isPlaceholderKey((string)($cfg['OPENAI_COMPAT_API_KEY'] ?? '')) &&
    trim((string)($cfg['OPENAI_COMPAT_MODEL'] ?? '')) !== '';

$useOpenAi = ($provider === 'openai' && $hasOpenAi);

if ($customApi === null && !$useOpenAi && isPlaceholderKey((string)($cfg['GEMINI_API_KEY'] ?? ''))) {
    respondJson(503, ['error' => '尚未配置 API 密钥，请点击顶部「API 接口」添加自定义接口，或在 Bluehost 的 api/config.php 中填写默认密钥。']);
}

$levelDirective = ($targetLevel === '' || $targetLevel === 'auto')
    ? '目标难度范围：智能推荐（请先评估原文真实词汇与语法难度，在 N5–N3 / N4–N2 / N3–N1 / N2–N1 中自动匹配最适合的范围，并在 section.tag 中标注如「N4 精读」或「N3 精读」）'
    : "目标难度范围：{$targetLevel}";

$parts = [$levelDirective];
if ($customPrompt !== '') {
    $parts[] = "额外分析要求：{$customPrompt}";
}
if ($rawText !== '') {
    $parts[] = "以下是待精读的日语原文：\n\n{$rawText}";
} else {
    $parts[] = "请直接阅读并解析附件 PDF（{$documentName}），严格按规范生成完整中日对照精读与 JLPT 双题库 JSON。";
}
$parts[] = '输出前请务必自检：① 日文字段（jpTitle、paragraphs[].jp、vocab[].word、grammar[].exJp、patterns[].ex、topVocab[].word）必须逐词用 <ruby>漢字<rt>平假名</rt></ruby> 标注准确读音，绝不漏标、也绝不整句套一个 ruby；② quizA 与 quizB 的 A/B/C/D/E/F 六类题必须全部填写非空数组，题干 q 与选项 o 必须是日语 JLPT 考试题（严禁中文阅读理解题），仅解析 e 使用简体中文；③ F 题排序的 a 必须是 ★ 位置对应正确选项的数组下标（0–3）。';
$userDirective = implode("\n\n", $parts);

$startedAt = microtime(true);

try {
    $rawOutput = '';
    $usage = ['input' => 0, 'output' => 0, 'total' => 0];
    $modelLabel = '';

    $activeProto = 'gemini';
    $activeBase = 'https://generativelanguage.googleapis.com/v1beta';
    $activeModel = (string)($cfg['GEMINI_MODEL'] ?? 'gemini-helium');
    $activeKey = (string)($cfg['GEMINI_API_KEY'] ?? '');

    if ($customApi !== null) {
        $activeProto = $customApi['proto'];
        $activeBase = $customApi['base'];
        $activeModel = $customApi['model'];
        $activeKey = $customApi['key'];
        $modelLabel = "{$customApi['name']} ({$activeModel})";
    } elseif ($useOpenAi) {
        $activeProto = 'openai';
        $activeBase = (string)$cfg['OPENAI_COMPAT_BASE_URL'];
        $activeModel = (string)$cfg['OPENAI_COMPAT_MODEL'];
        $activeKey = (string)$cfg['OPENAI_COMPAT_API_KEY'];
        $modelLabel = "OpenAI 兼容 ({$activeModel})";
    } else {
        $modelLabel = 'Gemini 服务端引擎';
    }

    if ($documentBase64 !== '' && $activeProto !== 'gemini') {
        $label = $customApi !== null ? $customApi['name'] : 'OpenAI 兼容模式';
        respondJson(400, ['error' => "当前接口（{$label}）仅支持文本输入，请粘贴正文或切换到 Google Gemini / 服务端默认引擎解析 PDF。"]);
    }

    $endpoint = buildProviderEndpoint($activeProto, $activeBase);
    $headers = ['Content-Type: application/json'];
    $payloadArr = [];

    if ($activeProto === 'openai') {
        $headers[] = 'Authorization: Bearer ' . $activeKey;
        $payloadArr = [
            'model' => $activeModel,
            'messages' => [
                ['role' => 'system', 'content' => $SYSTEM_INSTRUCTION],
                ['role' => 'user', 'content' => $userDirective],
            ],
            'response_format' => ['type' => 'json_object'],
        ];
        $host = strtolower((string)(parse_url($activeBase, PHP_URL_HOST) ?? ''));
        if ($host === 'kado.so' || str_ends_with($host, '.kado.so')) {
            $payloadArr['safety_identifier'] = 'wadoku_' . substr(hash('sha256', 'wadoku-lab:' . $activeKey), 0, 48);
        }
    } elseif ($activeProto === 'anthropic') {
        $headers[] = 'x-api-key: ' . $activeKey;
        $headers[] = 'anthropic-version: 2023-06-01';
        $payloadArr = [
            'model' => $activeModel,
            'max_tokens' => 8192,
            'system' => $SYSTEM_INSTRUCTION,
            'messages' => [
                ['role' => 'user', 'content' => $userDirective],
            ],
        ];
    } else {
        $headers[] = 'x-goog-api-key: ' . $activeKey;
        $headers[] = 'User-Agent: wadoku-lab-php';
        $inputBlocks = [];
        if ($documentBase64 !== '') {
            $commaPos = strpos($documentBase64, ',');
            $cleanB64 = $commaPos !== false ? substr($documentBase64, $commaPos + 1) : $documentBase64;
            $inputBlocks[] = [
                'type' => 'document',
                'mime_type' => 'application/pdf',
                'data' => $cleanB64,
            ];
        }
        $inputBlocks[] = [
            'type' => 'text',
            'text' => $userDirective,
        ];
        $payloadArr = [
            'model' => $activeModel,
            'system_instruction' => $SYSTEM_INSTRUCTION,
            'input' => $inputBlocks,
            'store' => false,
            'generation_config' => [
                'thinking_level' => 'low',
            ],
            'response_format' => [
                'type' => 'text',
                'mime_type' => 'application/json',
                'schema' => $WADOKU_SCHEMA,
            ],
        ];
    }

    $ch = curl_init($endpoint);
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_TIMEOUT => $timeout,
        CURLOPT_CONNECTTIMEOUT => 15,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_POSTFIELDS => json_encode($payloadArr, JSON_UNESCAPED_UNICODE),
    ]);
    $resp = curl_exec($ch);
    $curlErr = curl_error($ch);
    $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($resp === false) {
        throw new RuntimeException('请求上游 AI 接口失败：' . $curlErr);
    }
    if ($httpCode >= 300 && $httpCode < 400) {
        throw new RuntimeException('目标接口返回了重定向响应，请直接填写最终的 API Base URL。');
    }

    $json = json_decode((string)$resp, true);
    if (!is_array($json)) {
        if ($httpCode < 200 || $httpCode >= 300) {
            throw new RuntimeException("上游接口返回 HTTP {$httpCode}");
        }
        throw new RuntimeException('上游接口返回了非 JSON 响应，请检查 Base URL 是否正确。');
    }

    if ($httpCode < 200 || $httpCode >= 300) {
        $errMsg = '';
        if (isset($json['error']['message']) && is_string($json['error']['message'])) {
            $errMsg = $json['error']['message'];
        } elseif (isset($json['error']) && is_string($json['error'])) {
            $errMsg = $json['error'];
        } elseif (isset($json['message']) && is_string($json['message'])) {
            $errMsg = $json['message'];
        }
        throw new RuntimeException($errMsg !== '' ? $errMsg : "上游接口返回 HTTP {$httpCode}");
    }

    if ($activeProto === 'openai') {
        if (($json['choices'][0]['finish_reason'] ?? '') === 'length') {
            throw new RuntimeException('模型输出长度超限被截断，JSON 不完整。请尝试分段导入较短文本，或换用输出上限更高的模型。');
        }
        $rawOutput = (string)($json['choices'][0]['message']['content'] ?? '');
        $usage = [
            'input' => (int)($json['usage']['prompt_tokens'] ?? 0),
            'output' => (int)($json['usage']['completion_tokens'] ?? 0),
            'total' => (int)($json['usage']['total_tokens'] ?? 0),
        ];
    } elseif ($activeProto === 'anthropic') {
        $chunks = [];
        if (!empty($json['content']) && is_array($json['content'])) {
            foreach ($json['content'] as $block) {
                if (($block['type'] ?? '') === 'text' && isset($block['text'])) {
                    $chunks[] = (string)$block['text'];
                }
            }
        }
        $rawOutput = implode('', $chunks);
        $inTok = (int)($json['usage']['input_tokens'] ?? 0);
        $outTok = (int)($json['usage']['output_tokens'] ?? 0);
        $usage = [
            'input' => $inTok,
            'output' => $outTok,
            'total' => $inTok + $outTok,
        ];
    } else {
        $rawOutput = extractGeminiOutputText($json);
        $usage = [
            'input' => (int)($json['usage']['total_input_tokens'] ?? 0),
            'output' => (int)($json['usage']['total_output_tokens'] ?? 0),
            'total' => (int)($json['usage']['total_tokens'] ?? 0),
        ];
    }

    $parsed = extractJsonObject($rawOutput);
    $elapsed = round(microtime(true) - $startedAt, 2);

    respondJson(200, [
        'document' => [
            'meta' => $parsed['meta'] ?? '',
            'title' => $parsed['title'] ?? '日语精读学习稿',
            'intro' => $parsed['intro'] ?? '',
            'facts' => is_array($parsed['facts'] ?? null) ? $parsed['facts'] : [],
            'sections' => is_array($parsed['sections'] ?? null) ? $parsed['sections'] : [],
            'patterns' => is_array($parsed['patterns'] ?? null) ? $parsed['patterns'] : [],
            'topVocab' => is_array($parsed['topVocab'] ?? null) ? $parsed['topVocab'] : [],
        ],
        'quiz' => [
            'A' => balanceQuizBank($parsed['quizA'] ?? null),
            'B' => balanceQuizBank($parsed['quizB'] ?? null),
        ],
        'stats' => [
            'model' => $modelLabel,
            'usage' => $usage,
            'elapsed' => $elapsed,
            'generatedAt' => gmdate('c'),
        ],
    ]);
} catch (Throwable $e) {
    $msg = $e->getMessage();
    $code = 500;
    if (preg_match('/API_KEY_INVALID|PERMISSION_DENIED|401|403/i', $msg)) {
        $code = 403;
        $msg = $customApi !== null
            ? '自定义 API 密钥无效或权限不足，请在「API 接口」中核对后重试。'
            : 'api/config.php 中的 API 密钥无效或权限不足，请检查后重试。';
    } elseif (preg_match('/RESOURCE_EXHAUSTED|429/i', $msg)) {
        $code = 429;
        $msg = 'API 请求配额已达上限，请稍后再试。';
    }
    respondJson($code, ['error' => $msg]);
}
