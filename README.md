# Photos Agent

一个类似“微信 Alt+O 截屏翻译”的桌面小工具，但做成了 **可切换两种模式**：

- **截图翻译**
- **截图代码解析**

并且支持：

- `config.json` 功能开关
- 本地 API 接口
- 多厂商视觉模型 API
- 自定义供应商 `baseUrl`
- 中转 / relay `apiKey`
- OpenAI 兼容接口、Anthropic、Gemini

---

## 1. 功能概览

### 桌面侧

- 全局快捷键：默认 `Alt+O`
- 拉起全屏截图选择层
- 拖拽框选截图区域
- 若两个功能都开启，则弹出动作条：
  - 翻译
  - 代码解析
- 若只开启一个功能，则截图后直接调用该功能

### API 侧

默认监听：

- `GET /health`
- `GET /config`
- `PUT /config`
- `POST /analyze`
- `POST /capture`
- `GET /last-result`

默认地址：

`http://127.0.0.1:38951`

---

## 2. 目录结构

```txt
photos_agent/
├─ app/
│  ├─ main.js
│  ├─ preload.js
│  ├─ config.js
│  ├─ server.js
│  ├─ providers/
│  │  ├─ index.js
│  │  ├─ openai-compatible.js
│  │  ├─ anthropic.js
│  │  └─ gemini.js
│  └─ ui/
│     ├─ overlay.html / css / js
│     └─ result.html / css / js
├─ config.json
├─ config.example.json
├─ package.json
└─ start.bat
```

---

## 3. 安装与运行

> 这个项目更适合在 **Windows 主机** 上运行，而不是在 WSL 内直接跑 GUI。

### 安装依赖

```bash
npm install
```

### 运行

```bash
npm run start
```

或者 Windows 里直接双击：

```bat
start.bat
```

启动后：

- 程序常驻
- 快捷键默认 `Alt+O`
- 终端窗口别关，关了程序也会退出

---

## 4. 配置说明

核心配置文件：

- `config.json`

### 4.1 功能开关

```json
{
  "features": {
    "translate": true,
    "code": true,
    "apiServer": true,
    "autoCopyResult": false,
    "showResultWindow": true
  }
}
```

- `translate`: 是否启用截图翻译
- `code`: 是否启用代码截图解析
- `apiServer`: 是否启用本地 HTTP API
- `autoCopyResult`: 结果是否自动复制到剪贴板
- `showResultWindow`: 是否显示结果窗口

### 4.2 快捷键

```json
{
  "shortcuts": {
    "capture": "Alt+O"
  }
}
```

### 4.3 供应商 / 中转配置

#### OpenAI 兼容中转

```json
{
  "providers": {
    "current": "relay-openai",
    "relay-openai": {
      "enabled": true,
      "type": "openai-compatible",
      "baseUrl": "https://your-relay.example.com/v1",
      "apiKey": "YOUR_RELAY_API_KEY",
      "model": "gpt-4.1-mini"
    }
  }
}
```

#### OpenAI 官方

```json
{
  "providers": {
    "openai": {
      "enabled": true,
      "type": "openai-compatible",
      "baseUrl": "https://api.openai.com/v1",
      "apiKey": "YOUR_OPENAI_API_KEY",
      "model": "gpt-4.1-mini"
    }
  }
}
```

#### OpenRouter

```json
{
  "providers": {
    "openrouter": {
      "enabled": true,
      "type": "openai-compatible",
      "baseUrl": "https://openrouter.ai/api/v1",
      "apiKey": "YOUR_OPENROUTER_API_KEY",
      "model": "openai/gpt-4.1-mini"
    }
  }
}
```

#### Anthropic

```json
{
  "providers": {
    "anthropic": {
      "enabled": true,
      "type": "anthropic",
      "baseUrl": "https://api.anthropic.com",
      "apiKey": "YOUR_ANTHROPIC_API_KEY",
      "model": "claude-3-7-sonnet-latest"
    }
  }
}
```

#### Gemini

```json
{
  "providers": {
    "gemini": {
      "enabled": true,
      "type": "gemini",
      "baseUrl": "https://generativelanguage.googleapis.com",
      "apiKey": "YOUR_GEMINI_API_KEY",
      "model": "gemini-2.0-flash"
    }
  }
}
```

### 4.4 多厂商 fallback

```json
{
  "providers": {
    "current": "relay-openai",
    "fallback": ["gemini", "anthropic"]
  }
}
```

当主 provider 失败时，会按顺序尝试 fallback。

---

## 5. API 用法

### 5.1 健康检查

```bash
curl http://127.0.0.1:38951/health
```

### 5.2 获取配置

```bash
curl http://127.0.0.1:38951/config
```

### 5.3 更新配置

```bash
curl -X PUT http://127.0.0.1:38951/config \
  -H "Content-Type: application/json" \
  -d '{"features":{"code":false}}'
```

### 5.4 直接传图做识别

```bash
curl -X POST http://127.0.0.1:38951/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "mode": "translate",
    "imageBase64": "<BASE64_PNG>"
  }'
```

### 5.5 远程触发截图

```bash
curl -X POST http://127.0.0.1:38951/capture \
  -H "Content-Type: application/json" \
  -d '{"mode":"code"}'
```

---

## 6. 模式说明

### translate

适合：

- 英文 UI
- PDF/网页段落
- 报错信息
- 截图里的自然语言内容

### code

适合：

- 代码截图
- 报错栈
- 配置片段
- SQL / Shell / Python / JS 等片段

默认输出包括：

1. 尽可能还原的代码
2. 语言 / 框架判断
3. 代码作用
4. 潜在问题
5. 改进建议

---

## 7. 安全建议

如果你接的是中转或云 API：

1. 不要把 `config.json` 提交到公开仓库
2. API 默认只监听 `127.0.0.1`
3. 尽量使用单独的中转 key，而不是主账号高权限 key
4. 若截图里可能包含敏感信息，请先确认供应商隐私策略
5. 不建议把本地 API 改成 `0.0.0.0` 对外开放

---

## 8. 当前实现边界

这是一个可用 MVP，已经包含主流程，但仍有可继续增强的点：

- 多显示器更复杂场景可继续增强
- OCR + LLM 双通道可继续增强
- 托盘图标 / 设置面板还可以补
- Windows 安装包（NSIS）尚未加
- 自动粘贴翻译结果尚未加

如果你要继续扩，我建议下一步做：

1. 托盘 + 设置页
2. OCR 预处理
3. 历史记录
4. 一键复制代码块 / Markdown
5. 打包成 exe
