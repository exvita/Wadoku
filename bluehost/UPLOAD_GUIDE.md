# Bluehost 根目录（`public_html/`）上传指南

已配置 `vite.config.ts` 在执行 `npm run build` 时**自动将 `bluehost/.htaccess` 和 `bluehost/api/` 整合进 `dist/`**，只需打包并上传这一个文件夹即可。

## 打包后 `dist/` 结构

```text
dist/
├── .htaccess              ← 自动从 bluehost/.htaccess 复制（隐藏文件）
├── index.html
├── assets/
└── api/                   ← 自动从 bluehost/api/ 复制
    ├── config.example.php ← 上传后复制/重命名为 config.php 并填写密钥
    ├── health.php
    ├── analyze.php
    └── fetch-url.php
```

## 4 步上线

1. **在本地电脑打包**：
   ```bash
   npm install --legacy-peer-deps && npm run build
   ```
2. **上传 `dist/` 里的所有文件**：
   打开 Bluehost → **Advanced（cPanel）→ File Manager → `public_html/`**，把 `dist/` 里面的所有内容（包括隐藏文件 `.htaccess` 和 `api/` 文件夹）上传到 `public_html/`。
   > 若上传时看不到 `.htaccess`，请在 File Manager 右上角 **Settings** 勾选 **Show Hidden Files (dotfiles)**；如使用 zip 压缩上传，请确保连同 `.htaccess` 一起打包并在 `public_html/` 解压。
3. **配置密钥**：
   在 `public_html/api/` 里将 `config.example.php` 复制/重命名为 **`config.php`**，点击 **Edit**：
   - 使用 **Google Gemini**（默认，支持文本 + PDF）：填 `GEMINI_API_KEY`
   - 使用 **DeepSeek / 智谱 / 通义千问 / OpenRouter**：把 `AI_PROVIDER` 改成 `'openai'`，并填写 `OPENAI_COMPAT_BASE_URL`、`OPENAI_COMPAT_API_KEY`、`OPENAI_COMPAT_MODEL`
4. **验证**：
   浏览器打开 `https://你的域名/api/health`，看到 `"configured": true` 即表示全部连通。

## 常见问题

- **PHP 版本建议**：在 Bluehost cPanel → **MultiPHP Manager** 确认站点使用 **PHP 8.1 / 8.2 / 8.3**。
- **上传 PDF 报错或超时**：可在 cPanel → **MultiPHP INI Editor** 将 `post_max_size` 调至 `20M`、`max_execution_time` 调至 `150`。
- **安全说明**：`config.php` 已被 `.htaccess` 禁止外部直接访问，浏览器里不会暴露你的 API 密钥。
