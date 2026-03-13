const titleEl = document.getElementById('title');
const metaEl = document.getElementById('meta');
const previewEl = document.getElementById('preview');
const contentEl = document.getElementById('content');
const copyBtn = document.getElementById('copyBtn');
const retryBtn = document.getElementById('retryBtn');
const closeBtn = document.getElementById('closeBtn');

let currentText = '';
let currentMode = 'translate';

function applyPayload(payload) {
  if (!payload) return;
  if (payload.title) titleEl.textContent = payload.title;
  if (payload.meta) metaEl.textContent = payload.meta;
  if (payload.previewDataUrl) previewEl.src = payload.previewDataUrl;
  if (payload.content !== undefined) {
    currentText = payload.content;
    contentEl.textContent = payload.content;
  }
  if (payload.mode) {
    currentMode = payload.mode;
  }
}

window.photosAgent.onResultInit(applyPayload);
window.photosAgent.onResultUpdate(applyPayload);

copyBtn.addEventListener('click', async () => {
  await window.photosAgent.copyText(currentText || '');
  metaEl.textContent = `${metaEl.textContent} · 已复制`;
});

retryBtn.addEventListener('click', () => {
  window.photosAgent.retry(currentMode);
});

closeBtn.addEventListener('click', () => {
  window.photosAgent.closeWindow();
});
