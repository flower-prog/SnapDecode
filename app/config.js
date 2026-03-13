const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.join(__dirname, '..');
const CONFIG_PATH = path.join(ROOT_DIR, 'config.json');
const EXAMPLE_CONFIG_PATH = path.join(ROOT_DIR, 'config.example.json');

const DEFAULT_CONFIG = {
  app: { name: 'Photos Agent' },
  shortcuts: { capture: 'Alt+A' },
  features: {
    translate: true,
    code: true,
    apiServer: true,
    autoCopyResult: false,
    showResultWindow: true,
  },
  behavior: {
    defaultMode: 'translate',
    language: 'zh-CN',
    temperature: 0.2,
    maxTokens: 1200,
  },
  api: {
    enabled: true,
    host: '127.0.0.1',
    port: 38951,
    cors: true,
  },
  providers: {
    current: 'relay-openai',
    fallback: [],
    'relay-openai': {
      enabled: true,
      type: 'openai-compatible',
      baseUrl: 'https://your-relay.example.com/v1',
      apiKey: 'YOUR_RELAY_API_KEY',
      model: 'gpt-4.1-mini',
      imageDetail: 'auto',
      headers: {},
    },
  },
  prompts: {
    translateSystem:
      '你是截图翻译助手。先忠实识别截图文本，再给出自然、简洁、准确的中文翻译；必要时补一句术语说明。',
    translateUser:
      '请识别并翻译这张截图中的文字。如果混有界面元素，请只提取用户真正关心的文本，并给出简洁中文结果。',
    codeSystem:
      '你是代码截图分析助手。请尽量准确识别截图中的代码，再解释其用途、关键逻辑、潜在问题和可改进点。',
    codeUser:
      '请解析这张代码截图，输出：1) 尽可能还原的代码；2) 语言/框架；3) 代码作用；4) 潜在问题；5) 建议。',
  },
};

function isObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value);
}

function deepMerge(base, override) {
  if (!isObject(base) || !isObject(override)) {
    return override === undefined ? base : override;
  }

  const output = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (Array.isArray(value)) {
      output[key] = [...value];
      continue;
    }
    output[key] = key in base ? deepMerge(base[key], value) : value;
  }
  return output;
}

function ensureConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    if (fs.existsSync(EXAMPLE_CONFIG_PATH)) {
      fs.copyFileSync(EXAMPLE_CONFIG_PATH, CONFIG_PATH);
    } else {
      fs.writeFileSync(CONFIG_PATH, JSON.stringify(DEFAULT_CONFIG, null, 2), 'utf8');
    }
  }
}

function loadConfig() {
  ensureConfig();
  const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
  const parsed = JSON.parse(raw);
  return deepMerge(DEFAULT_CONFIG, parsed);
}

function saveConfig(nextConfig) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(nextConfig, null, 2), 'utf8');
  return nextConfig;
}

function updateConfig(patch) {
  const current = loadConfig();
  const nextConfig = deepMerge(current, patch);
  saveConfig(nextConfig);
  return nextConfig;
}

module.exports = {
  ROOT_DIR,
  CONFIG_PATH,
  EXAMPLE_CONFIG_PATH,
  DEFAULT_CONFIG,
  loadConfig,
  saveConfig,
  updateConfig,
};
