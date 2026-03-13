const path = require('path');
const {
  app,
  BrowserWindow,
  clipboard,
  desktopCapturer,
  globalShortcut,
  ipcMain,
  nativeImage,
  screen,
  shell,
} = require('electron');

const { CONFIG_PATH, loadConfig, updateConfig } = require('./config');
const { analyzeImage } = require('./providers');
const { createApiServer } = require('./server');

let overlayWindow = null;
let resultWindow = null;
let apiServer = null;
let lastResult = null;
let currentCaptureContext = null;
let currentConfig = loadConfig();

function getConfig() {
  currentConfig = loadConfig();
  return currentConfig;
}

function setConfig(patch) {
  currentConfig = updateConfig(patch);
  registerShortcuts();
  bootApiServer();
  return currentConfig;
}

function getEnabledModes(config) {
  const modes = [];
  if (config.features.translate) modes.push('translate');
  if (config.features.code) modes.push('code');
  return modes;
}

async function getDisplaySource(display) {
  const width = Math.max(1, Math.round(display.bounds.width * display.scaleFactor));
  const height = Math.max(1, Math.round(display.bounds.height * display.scaleFactor));
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width, height },
    fetchWindowIcons: false,
  });

  const exact = sources.find((source) => String(source.display_id) === String(display.id));
  return exact || sources[0];
}

function ensureResultWindow() {
  if (resultWindow && !resultWindow.isDestroyed()) {
    return resultWindow;
  }

  resultWindow = new BrowserWindow({
    width: 1100,
    height: 760,
    autoHideMenuBar: true,
    backgroundColor: '#111827',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    title: 'Photos Agent',
  });

  resultWindow.loadFile(path.join(__dirname, 'ui', 'result.html'));
  resultWindow.on('closed', () => {
    resultWindow = null;
  });
  return resultWindow;
}

function sendResultUpdate(payload, init = false) {
  const windowRef = ensureResultWindow();
  windowRef.show();
  windowRef.focus();
  const channel = init ? 'result:init' : 'result:update';
  if (windowRef.webContents.isLoading()) {
    windowRef.webContents.once('did-finish-load', () => {
      windowRef.webContents.send(channel, payload);
    });
  } else {
    windowRef.webContents.send(channel, payload);
  }
}

function cropImageToBase64(sourceDataUrl, selection, windowBounds) {
  const image = nativeImage.createFromDataURL(sourceDataUrl);
  const imageSize = image.getSize();
  const scaleX = imageSize.width / windowBounds.width;
  const scaleY = imageSize.height / windowBounds.height;
  const cropRect = {
    x: Math.max(0, Math.round(selection.x * scaleX)),
    y: Math.max(0, Math.round(selection.y * scaleY)),
    width: Math.max(1, Math.round(selection.width * scaleX)),
    height: Math.max(1, Math.round(selection.height * scaleY)),
  };
  return image.crop(cropRect).toPNG().toString('base64');
}

async function analyzeBase64({ imageBase64, mode = 'translate', providerName }) {
  const config = getConfig();
  const result = await analyzeImage({ config, imageBase64, mode, providerName });
  lastResult = {
    at: new Date().toISOString(),
    ...result,
  };
  if (config.features.autoCopyResult) {
    clipboard.writeText(result.text);
  }
  return lastResult;
}

async function handleSelection({ mode, selection }) {
  if (!currentCaptureContext) return;

  const capture = currentCaptureContext;
  currentCaptureContext = null;
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.close();
  }
  overlayWindow = null;

  const previewBase64 = cropImageToBase64(capture.screenshotDataUrl, selection, capture.windowSize);
  const previewDataUrl = `data:image/png;base64,${previewBase64}`;

  if (getConfig().features.showResultWindow) {
    sendResultUpdate(
      {
        title: mode === 'code' ? '代码截图解析' : '截图翻译',
        meta: '识别中…',
        content: '正在调用视觉模型，请稍等…',
        previewDataUrl,
        mode,
      },
      true,
    );
  }

  try {
    const result = await analyzeBase64({ imageBase64: previewBase64, mode });
    if (getConfig().features.showResultWindow) {
      sendResultUpdate({
        title: mode === 'code' ? '代码截图解析' : '截图翻译',
        meta: `provider=${result.provider} · model=${result.model}`,
        content: result.text,
        previewDataUrl,
        mode,
      });
    }
  } catch (error) {
    if (getConfig().features.showResultWindow) {
      sendResultUpdate({
        title: mode === 'code' ? '代码截图解析失败' : '截图翻译失败',
        meta: '调用失败',
        content: error.message,
        previewDataUrl,
        mode,
      });
    }
  }
}

async function startCapture(forcedMode = null) {
  const config = getConfig();
  const enabledModes = getEnabledModes(config);
  if (!enabledModes.length) {
    throw new Error('translate/code 功能都被关闭了，请在 config.json 打开至少一个');
  }

  if (forcedMode && !enabledModes.includes(forcedMode)) {
    throw new Error(`模式 ${forcedMode} 已被禁用`);
  }

  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.focus();
    return;
  }

  const point = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(point);
  const source = await getDisplaySource(display);
  const screenshotDataUrl = source.thumbnail.toDataURL();

  currentCaptureContext = {
    screenshotDataUrl,
    windowSize: {
      width: display.bounds.width,
      height: display.bounds.height,
    },
  };

  overlayWindow = new BrowserWindow({
    x: display.bounds.x,
    y: display.bounds.y,
    width: display.bounds.width,
    height: display.bounds.height,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    fullscreenable: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  overlayWindow.setAlwaysOnTop(true, 'screen-saver');
  overlayWindow.loadFile(path.join(__dirname, 'ui', 'overlay.html'));
  overlayWindow.on('closed', () => {
    overlayWindow = null;
    currentCaptureContext = null;
  });
  overlayWindow.webContents.once('did-finish-load', () => {
    overlayWindow.webContents.send('overlay:init', {
      appName: config.app.name,
      screenshotDataUrl,
      enabledModes,
      forcedMode,
      defaultMode: config.behavior.defaultMode,
    });
  });
}

function registerShortcuts() {
  globalShortcut.unregisterAll();
  const config = getConfig();
  if (!getEnabledModes(config).length) return;

  const ok = globalShortcut.register(config.shortcuts.capture || 'Alt+A', () => {
    startCapture().catch((error) => {
      console.error('[photos-agent] capture failed:', error);
    });
  });

  if (!ok) {
    console.warn(`[photos-agent] 快捷键注册失败: ${config.shortcuts.capture}`);
  }
}

function bootApiServer() {
  if (apiServer) {
    apiServer.stop();
    apiServer = null;
  }
  apiServer = createApiServer({
    getConfig,
    setConfig,
    analyzeBase64,
    startCapture,
    getLastResult: () => lastResult,
  });
  apiServer.start();
}

ipcMain.on('overlay:complete', (_event, payload) => {
  handleSelection(payload).catch((error) => {
    console.error('[photos-agent] selection failed:', error);
  });
});

ipcMain.on('overlay:cancel', () => {
  if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.close();
});

ipcMain.handle('result:copy', async (_event, text) => {
  clipboard.writeText(text || '');
  return { ok: true };
});

ipcMain.on('result:retry', (_event, payload) => {
  startCapture(payload.mode).catch((error) => {
    console.error('[photos-agent] retry failed:', error);
  });
});

ipcMain.on('window:close', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win && !win.isDestroyed()) win.close();
});

app.whenReady().then(() => {
  registerShortcuts();
  bootApiServer();
  console.log(`[photos-agent] ready. config=${CONFIG_PATH}`);
  console.log(`[photos-agent] shortcut=${getConfig().shortcuts.capture}`);
  shell.beep();
});

app.on('window-all-closed', (event) => {
  event.preventDefault();
});

app.on('activate', () => {
  if (!overlayWindow && !resultWindow) {
    startCapture().catch(() => {});
  }
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (apiServer) apiServer.stop();
});
