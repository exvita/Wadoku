# 和文精读社｜和読ラボ（WadokuLab）

面向手机端、电脑端阅读与 A4 纸质打印优化的中日对照日语精读与 JLPT 双题库学习应用。内置完整示范精读材料，并通过 Node / Bluehost PHP 后端代理安全调用 AI 模型，支持将任意日语文本、文档（TXT/MD/CSV/PDF）或网页正文一键整理为带假名注音的精读页面与 JLPT 双题库。

## V1.1 更新内容

1. **多接口切换与可选备份**：新增「API 接口」管理（支持智谱、Kado、DeepSeek、OpenAI、Gemini、Anthropic 等），支持连通性测试；导出/导入 JSON 时可选备份 API 配置（默认不勾选）。
2. **手机端与电脑端适配**：工具栏电脑端单行居中、手机端两行排布；手机端新增固定顶部导航与堆叠式生词/汇总表；全站禁用输入框自动放大。
3. **智能推荐与网页去噪**：目标 JLPT 范围默认设为「智能推荐」；网页抓取自动剔除图注、广告与相关推荐，单篇文章完整保留正文段落。
4. **逐词注音与 JLPT 日语题库**：强化全篇逐词 `<ruby>` 假名注音规范；修正题库模板禁止中文阅读理解题、确保 A–F 均为日语 JLPT 考试题，并实时统计各题库题数。
5. **容错防白屏与 Bluehost 打包**：新增数据归一化与异常恢复页；构建时自动将 Bluehost PHP 代理与 `.htaccess` 复制到 `dist/`。

---

<div style="margin-left: 1.5em; font-size: 0.85em; color: #78716c; opacity: 0.65;">

### V1.0（历史版本）

#### 核心功能

- **多端阅读与 A4 打印**
  - 自适应手机端与电脑端排版，支持字号（13–22px）、版心宽度（A4 / 宽屏 / 大屏）、主题（白天 / 黑夜 / 自动）及假名注音显示开关。
  - 点击「打印 A4」自动展开全部生词、语法精讲与当前题库的 30 道题目，采用白底高对比度打印样式并控制分页。
- **中日对照精读与安全注音**
  - 逐段对照显示日文原文（含 `<ruby>` 振假名）与中文译文。
  - 每章附「一词一行」生词表、逐条编号的词汇/语法详解（带例句与易混对比）及高频易错补充。
  - 使用安全解析器渲染 `<ruby>` 与基础强调标签，无原始 HTML 注入风险。
- **JLPT 6 大题型 × 双题库 + 随机组卷**
  - 覆盖汉字假名、词汇填空、近义替换、单词用法、语法填空、4 选排序★ 6 类题型。
  - 支持题库 A（30 题）、题库 B（30 题）以及从 A+B 随机抽取的题库 C（30 题），内置自动批改、错题高亮与答案解析。
- **多种导入与导出方式**
  - 支持上传 `.txt` / `.md` / `.csv` / `.pdf`（10MB 以内，Gemini 引擎直读解析）、后端代理抓取网页正文或直接粘贴日文。
  - 支持导出/导入 JSON 学习数据与偏好、导出 `wadoku-lab-skill.md`、保存离线可读/可打印 HTML、以及原生 Canvas 生成章节学习卡片 PNG。
  - 已移除文章内插图槽位与传图功能，仅保留双语 SVG 示意图，页面更简洁适合学习与打印。
- **后端代理架构（解决单页 CORS 报错）**
  - 所有 AI 调用和网页抓取均通过后端 Express 路由完成，不在浏览器中直接发起跨域请求或存放 API 密钥。

#### 环境要求

- **Node.js** >= 22.6（推荐 Node.js 22 LTS；`npm start` 直接使用 `node server.ts` 运行）
- **npm** >= 10

#### 快速开始（本地开发）

1. **安装依赖**

   ```bash
   npm install
   ```

2. **配置环境变量**

   复制 `.env.example` 为 `.env`：

   ```bash
   cp .env.example .env
   ```

   按需填写密钥（详见下方「环境变量说明」）。

3. **启动开发服务**

   ```bash
   npm run dev
   ```

   默认访问 `http://localhost:3000`。

#### 环境变量说明

在 `.env` 文件或托管平台的环境变量/Secrets 面板中配置：

##### 方案 A：使用 Google Gemini（默认，支持文本与 PDF）

```env
AI_PROVIDER="gemini"
GEMINI_API_KEY="填入你的 Gemini API Key"
```

##### 方案 B：使用 OpenAI 兼容接口（DeepSeek / 智谱 / 通义千问 / OpenRouter 等）

```env
AI_PROVIDER="openai"
OPENAI_COMPAT_BASE_URL="https://api.deepseek.com/v1"
OPENAI_COMPAT_API_KEY="填入你的 API Key"
OPENAI_COMPAT_MODEL="deepseek-chat"
```

> 说明：切换为 `openai` 模式时仅支持纯文本/网页抓取分析；解析扫描或图文 PDF 请使用默认 `gemini` 模式。

##### 可选参数

```env
PORT=3000
APP_URL="https://your-domain.com"
```

#### 生产构建与部署

1. **构建前端静态资源**

   ```bash
   npm run build
   ```

2. **启动生产服务**

   ```bash
   NODE_ENV=production npm start
   ```

3. **使用 PM2 后台常驻运行（推荐 VPS 部署）**

   ```bash
   npm install -g pm2
   NODE_ENV=production pm2 start "npm start" --name wadoku-lab
   pm2 save
   ```

4. **Nginx 反向代理参考**

   ```nginx
   server {
       listen 80;
       server_name your-domain.com;

       client_max_body_size 15m;

       location / {
           proxy_pass http://127.0.0.1:3000;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }
   }
   ```

   建议通过 Certbot 或宝塔面板为域名启用 HTTPS。

#### 项目结构

```text
├── server.ts                  # Express 后端（Vite 开发中间件 / 静态托管 / AI 与抓取代理）
├── .env.example               # 环境变量模板（无真实密钥）
├── index.html                 # HTML 入口与字体/元数据配置
├── package.json               # 依赖与脚本配置
└── src/
    ├── App.tsx                # 主应用布局、阅读偏好、导入导出与打印控制
    ├── index.css              # Tailwind v4 主题变量、注音与 A4 打印样式
    ├── data/demoData.ts       # 内置示范精读材料与 60 题双题库
    ├── types/wadoku.ts        # TypeScript 类型定义
    ├── utils/
    │   ├── safeRuby.tsx       # 安全 <ruby> / 基础内联标签 React 解析器
    │   └── wadokuUtils.ts     # 题库随机组卷、离线 HTML 导出与 Canvas 卡片生成
    └── components/
        ├── BilingualDiagram.tsx # 双语 SVG 流程图组件
        ├── DisplayDrawer.tsx    # 显示与排版设置抽屉
        ├── ExportCardModal.tsx  # 章节卡片 PNG 预览与下载弹窗
        ├── ImportDrawer.tsx     # 文档/网页/文本导入与 AI 生成抽屉
        ├── QuizSection.tsx      # JLPT 6 大题型互动练习与自动批改
        └── SectionCard.tsx      # 单章精读卡片（无插图槽位）
```

#### 后端接口说明

| 接口 | 方法 | 说明 |
| --- | --- | --- |
| `/api/health` | `GET` | 返回当前服务端 AI 提供商与配置状态（不暴露密钥） |
| `/api/analyze` | `POST` | 接收日文文本或 PDF Base64，返回精读 JSON、双题库与耗时统计 |
| `/api/fetch-url` | `POST` | 服务端安全抓取目标网页正文（含私有地址拦截、超时与体积限制） |

#### 常用脚本

- `npm run dev` — 启动开发服务器（`tsx server.ts`，端口 3000）
- `npm run build` — 使用 Vite 构建生产包到 `dist/`
- `npm start` — 使用 `node server.ts` 启动服务
- `npm run lint` — 运行 TypeScript 类型检查（`tsc --noEmit`）

#### 常见问题

1. **为什么之前单个 HTML 页面直接填 API Key 会报错？**
   大多数大模型接口（尤其是国内模型服务商）会拦截浏览器的直接跨域请求（CORS），并且将密钥放在前端页面中也存在泄漏风险。改成「前端页面 + `server.ts` 后端代理 + `.env`」后即可稳定调用。
2. **打印时题库没有全部显示？**
   点击页面右上角的「打印 A4」按钮（或直接使用浏览器打印），应用会自动展开全部生词、语法讲解与当前题库的 30 道题目。
3. **PDF 上传失败或提示过大？**
   单个 PDF 建议控制在 10MB 以内；若超过限制，请先压缩 PDF 或直接复制正文粘贴到文本框中。

</div>
