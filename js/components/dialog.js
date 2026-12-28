import { $, escapeHtml } from '../dom.js';

const dialog = $('dialog');
let current = null; // { canClose, onClose, trigger }
let lastClicked = null;

// Safari 点按钮时不给它焦点，所以自己记住是从哪个按钮打开的。
document.addEventListener('click', event => (lastClicked = event.target.closest('button')), true);

// 全站只有这一个弹窗。已经打开时不会再开第二个，返回 null。
export function openDialog({ title, content, className = '', canClose = () => true, onClose }) {
  if (dialog.open) return null;
  current = { canClose, onClose, trigger: lastClicked };
  dialog.className = className;
  dialog.innerHTML = `
    <div class="dialog-body">
      <div class="dialog-header">
        <h2 id="dialogTitle">${escapeHtml(title)}</h2>
        <button type="button" class="icon-button" data-close aria-label="关闭"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>
      </div>
      ${content}
    </div>`;
  dialog.showModal();
  return dialog;
}

export function closeDialog() {
  if (current?.canClose()) dialog.close();
}

// 页面已经换了，不管能不能关都关掉。
export function dismissDialog() {
  if (dialog.open) dialog.close();
}

dialog.addEventListener('close', () => {
  const { onClose, trigger } = current;
  current = null;
  onClose?.();
  dialog.replaceChildren();
  if (trigger?.isConnected) trigger.focus({ preventScroll: true });
});
dialog.addEventListener('cancel', event => {
  if (!current.canClose()) event.preventDefault();
});

// 按下和松开都在弹窗外才关闭，避免选中文字时拖出去误关。
let pressedOutside = false;
dialog.addEventListener('pointerdown', event => (pressedOutside = event.target === dialog));
dialog.addEventListener('click', event => {
  if (event.target.closest('[data-close]') || (event.target === dialog && pressedOutside)) closeDialog();
});
