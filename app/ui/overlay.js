const screenshot = document.getElementById('screenshot');
const selectionEl = document.getElementById('selection');
const toolbar = document.getElementById('toolbar');
const translateBtn = document.getElementById('translateBtn');
const codeBtn = document.getElementById('codeBtn');
const cancelBtn = document.getElementById('cancelBtn');

let startPoint = null;
let currentSelection = null;
let dragging = false;
let options = {
  enabledModes: ['translate', 'code'],
  forcedMode: null,
  defaultMode: 'translate',
};

function clampRect(rect) {
  const x = Math.max(0, Math.min(rect.x, window.innerWidth));
  const y = Math.max(0, Math.min(rect.y, window.innerHeight));
  const width = Math.max(1, Math.min(rect.width, window.innerWidth - x));
  const height = Math.max(1, Math.min(rect.height, window.innerHeight - y));
  return { x, y, width, height };
}

function updateSelection(x1, y1, x2, y2) {
  const rect = clampRect({
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1),
  });
  currentSelection = rect;
  selectionEl.style.display = 'block';
  selectionEl.style.left = `${rect.x}px`;
  selectionEl.style.top = `${rect.y}px`;
  selectionEl.style.width = `${rect.width}px`;
  selectionEl.style.height = `${rect.height}px`;
}

function placeToolbar() {
  if (!currentSelection) return;
  const x = Math.min(currentSelection.x, window.innerWidth - toolbar.offsetWidth - 12);
  const below = currentSelection.y + currentSelection.height + 10;
  const y = below + toolbar.offsetHeight < window.innerHeight
    ? below
    : Math.max(12, currentSelection.y - toolbar.offsetHeight - 10);
  toolbar.style.left = `${Math.max(12, x)}px`;
  toolbar.style.top = `${y}px`;
}

function visibleModes() {
  return options.enabledModes || [];
}

function finish(mode) {
  if (!currentSelection || currentSelection.width < 8 || currentSelection.height < 8) return;
  window.photosAgent.completeSelection({
    mode,
    selection: currentSelection,
  });
}

function revealActions() {
  const modes = visibleModes();
  if (!currentSelection || currentSelection.width < 8 || currentSelection.height < 8) return;

  translateBtn.style.display = modes.includes('translate') ? 'inline-flex' : 'none';
  codeBtn.style.display = modes.includes('code') ? 'inline-flex' : 'none';

  if (options.forcedMode) {
    finish(options.forcedMode);
    return;
  }

  if (modes.length === 1) {
    finish(modes[0]);
    return;
  }

  toolbar.classList.remove('hidden');
  requestAnimationFrame(placeToolbar);
}

window.photosAgent.onOverlayInit((payload) => {
  options = payload;
  screenshot.src = payload.screenshotDataUrl;
  document.title = payload.appName || 'Photos Agent';
});

window.addEventListener('mousedown', (event) => {
  dragging = true;
  toolbar.classList.add('hidden');
  startPoint = { x: event.clientX, y: event.clientY };
  updateSelection(event.clientX, event.clientY, event.clientX, event.clientY);
});

window.addEventListener('mousemove', (event) => {
  if (!dragging || !startPoint) return;
  updateSelection(startPoint.x, startPoint.y, event.clientX, event.clientY);
});

window.addEventListener('mouseup', (event) => {
  if (!dragging || !startPoint) return;
  dragging = false;
  updateSelection(startPoint.x, startPoint.y, event.clientX, event.clientY);
  revealActions();
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    window.photosAgent.cancelSelection();
  }
  if (event.key === 'Enter') {
    const modes = visibleModes();
    const mode = options.forcedMode || options.defaultMode || modes[0];
    if (mode) finish(mode);
  }
});

toolbar.addEventListener('mousedown', (event) => event.stopPropagation());
toolbar.addEventListener('mouseup', (event) => event.stopPropagation());
translateBtn.addEventListener('click', () => finish('translate'));
codeBtn.addEventListener('click', () => finish('code'));
cancelBtn.addEventListener('click', () => window.photosAgent.cancelSelection());
