# 和文精读社｜和読ラボ（WadokuLab）

面向手机端、电脑端阅读与 A4 纸质打印优化的中日对照日语精读与 JLPT 双题库学习应用。内置完整示范精读材料，并通过 Node / Bluehost PHP 后端代理安全调用 AI 模型，支持将任意日语文本、文档（TXT/MD/CSV/PDF）或网页正文一键整理为带假名注音的精读页面与 JLPT 双题库。

## V1.2 更新内容（最新）

1. **顶部固定 3 个主标签页**：统一为「原文精读 / JLPT 60题自测 / 知识速查」（电脑端与手机端顶部固定切换，打印 A4 时自动输出全部三部分）。
2. **随文精读 + 新增「知识速查」页**：生词表与编号精讲紧跟对应段落下方，默认展开且支持折叠；新增独立「知识速查」页汇总历史年表、关键人物/地名、文化与术语对比、核心数字及高频句型词汇。
3. **阅读与检索辅助条**：在「原文精读」内提供注音显隐、中文译文显隐、`A- / A+` 字号调节，以及按关键词和 JLPT 等级筛选内嵌生词的轻量检索条。
4. **题库判分记录与答案随机分布**：自动批改后标红错题、标橙未作答并保留每题作答记录与错题汇总；每题答案与解析默认收起、可逐题展开；正确答案编号（1/2/3/4）随机均衡分布，避免集中在第 1 项。
5. **Skill V1.2 与零 JS 静态离线直出**：导出 HTML 升级为纯 CSS 标签/切换 + 原生 `<details>` 折叠的零 JS 静态直出页面，禁用首帧 `opacity: 0` 动画并兼容窄屏横向滚动；全站改用相对路径 `./`，兼容子目录部署（如 `/wadoku/`）。

---

<div style="margin-left: 1.5em; font-size: 0.8em; color: #9ca3af; opacity: 0.65;">

> <sub><strong>V1.1（历史版本）</strong></sub>
>
> <sub>1. 多接口切换与可选备份：新增「API 接口」管理（支持智谱、Kado、DeepSeek、OpenAI、Gemini、Anthropic 等），支持连通性测试；导出/导入 JSON 时可选备份 API 配置（默认不勾选）。</sub>
> <sub>2. 手机端与电脑端适配：工具栏电脑端单行居中、手机端两行排布；手机端新增固定顶部导航与堆叠式生词/汇总表；全站禁用输入框自动放大。</sub>
> <sub>3. 智能推荐与网页去噪：目标 JLPT 范围默认设为「智能推荐」；网页抓取自动剔除图注、广告与相关推荐，单篇文章完整保留正文段落。</sub>
> <sub>4. 逐词注音与 JLPT 日语题库：强化全篇逐词 <code>&lt;ruby&gt;</code> 假名注音规范；修正题库模板禁止中文阅读理解题、确保 A–F 均为日语 JLPT 考试题，并实时统计各题库题数。</sub>
> <sub>5. 容错防白屏与 Bluehost 打包：新增数据归一化与异常恢复页；构建时自动将 Bluehost PHP 代理与 <code>.htaccess</code> 复制到 <code>dist/</code>。</sub>

<br>

<details>
<summary><sub><span style="color:#9ca3af;">V1.0（更早历史版本 · 核心功能 / 本地运行 / 部署说明，点击展开）</span></sub></summary>

<div style="margin-left: 1em; font-size: 0.78em; color: #9ca3af; opacity: 0.55;">

> <sub><strong>核心功能</strong></sub>
> <sub>• 多端阅读与 A4 打印：自适应手机端与电脑端排版，支持字号（13–22px）、版心宽度、亮/暗主题与注音开关；打印 A4 自动展开全部生词、语法精讲与题库。</sub>
> <sub>• 中日对照精读与安全注音：逐段对照日文原文（含 <code>&lt;ruby&gt;</code> 振假名）与中文译文，使用安全解析器渲染。</sub>
> <sub>• JLPT 6 大题型 × 双题库 + 随机组卷：覆盖汉字假名、词汇填空、近义替换、单词用法、语法填空、4 选排序★，支持 A/B/C 三套题库与自动批改。</sub>
> <sub>• 多种导入与导出方式：支持上传 <code>.txt</code> / <code>.md</code> / <code>.csv</code> / <code>.pdf</code>、网页抓取、直接粘贴；支持 JSON、Skill Markdown、离线 HTML 及章节 PNG 卡片导出。</sub>
> <sub>• 后端代理架构：所有 AI 调用和网页抓取经由后端 Express / Bluehost PHP 代理完成，避免 CORS 报错与前端密钥泄漏。</sub>

> <sub><strong>环境要求与快速开始</strong></sub>
> <sub>• Node.js &gt;= 22.6，npm &gt;= 10</sub>
> <sub>• <code>npm install</code> → 复制 <code>.env.example</code> 为 <code>.env</code> 并填入密钥 → <code>npm run dev</code>（默认端口 3000）</sub>
> <sub>• 方案 A（Gemini 默认，支持文本与 PDF）：<code>AI_PROVIDER="gemini"</code> + <code>GEMINI_API_KEY</code></sub>
> <sub>• 方案 B（OpenAI 兼容接口）：<code>AI_PROVIDER="openai"</code> + <code>OPENAI_COMPAT_BASE_URL</code> / <code>OPENAI_COMPAT_API_KEY</code> / <code>OPENAI_COMPAT_MODEL</code></sub>
> <sub>• 可选参数：<code>PORT=3000</code>、<code>APP_URL</code></sub>

> <sub><strong>生产构建与部署</strong></sub>
> <sub>• <code>npm run build</code> 构建前端到 <code>dist/</code>（自动附带 Bluehost PHP 代理与 <code>.htaccess</code>）</sub>
> <sub>• <code>NODE_ENV=production npm start</code> 启动 Node 服务（推荐 PM2 常驻 + Nginx 反向代理，<code>client_max_body_size 15m</code>）</sub>
> <sub>• 常用脚本：<code>npm run dev</code> / <code>npm run build</code> / <code>npm start</code> / <code>npm run lint</code></sub>

> <sub><strong>主要目录与接口</strong></sub>
> <sub>• <code>server.ts</code>（Express + AI/抓取代理）、<code>bluehost/api/</code>（PHP 代理）、<code>src/App.tsx</code>、<code>src/components/</code>、<code>src/utils/wadokuUtils.ts</code>、<code>src/data/demoData.ts</code></sub>
> <sub>• <code>GET /api/health</code>（健康状态，不暴露密钥）、<code>POST /api/analyze</code>（精读与题库生成）、<code>POST /api/fetch-url</code>（网页抓取去噪）</sub>

> <sub><strong>常见问题</strong></sub>
> <sub>• 单 HTML 直接填 Key 会触发 CORS 且有泄漏风险，改用后端代理可稳定调用。</sub>
> <sub>• 打印时请点右上角「打印 A4」，会自动展开全部精讲、词表与题目解析。</sub>
> <sub>• 单个 PDF 建议控制在 10MB 以内。</sub>

</div>
</details>

</div>
