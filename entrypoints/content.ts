export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  runAt: 'document_idle',
  main() {
    const type = document.contentType || '';
    if (type && type !== 'application/json' && !type.endsWith('+json')) return;
    // textContent 不受样式与换行影响，比 innerText 更适合取原始 JSON 文本
    const source = document.body?.textContent ?? '';
    let data: unknown;
    try { data = JSON.parse(source); } catch { return; }

    const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

    /** 剪贴板降级方案：Clipboard API 不可用时走隐藏 textarea */
    const copy = async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const helper = document.createElement('textarea');
        helper.value = text;
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        helper.remove();
      }
    };

    const render = (value: unknown, path: string): string => {
      if (value === null || typeof value !== 'object') return `<span class="jt-primitive">${esc(JSON.stringify(value))}</span>`;
      const entries = Array.isArray(value) ? value.map((v, i) => [String(i), v] as const) : Object.entries(value as Record<string, unknown>);
      const children = entries.map(([k, v]) => {
        const p = Array.isArray(value) ? `${path}[${k}]` : path ? `${path}.${k}` : k;
        return `<div class="jt-row"><span class="jt-key" data-path="${esc(p)}">${esc(k)}</span>: ${render(v, p)}</div>`;
      }).join('');
      return `<details open><summary>${Array.isArray(value) ? '数组' : '对象'} (${entries.length})</summary><div class="jt-children">${children || '<span class="jt-muted">空</span>'}</div></details>`;
    };

    document.documentElement.innerHTML = `<head><title>JSON Toolkit</title><meta charset="utf-8"></head><body><main class="jt-app"><header><b>◈ JSON Toolkit</b><span>本地 JSON 树形视图 · 点击字段复制 JSONPath</span><button id="jt-copy">复制 JSON</button></header><section>${render(data, '')}</section></main><style>*{box-sizing:border-box}body{margin:0;background:#f4f6f9;color:#1f2329;font:13px/1.6 ui-monospace,SFMono-Regular,Consolas,monospace}.jt-app{max-width:1100px;margin:auto;padding:24px}.jt-app header{display:flex;align-items:center;gap:18px;margin-bottom:20px;padding:12px;background:#fff;border:1px solid #e3e6eb;border-radius:10px}.jt-app header b{color:#2f6feb;font-size:16px}.jt-app header span{color:#6b7280;flex:1}.jt-app button{background:#fff;color:#414852;border:1px solid #d8dde4;border-radius:6px;padding:6px 12px;cursor:pointer}details{margin-left:16px}summary{color:#6b7280;cursor:pointer}.jt-row{padding-left:12px;border-left:1px solid #e6e9ee}.jt-key{color:#2f6feb;cursor:pointer}.jt-key:hover{text-decoration:underline}.jt-primitive{color:#b4462f}.jt-muted{color:#8a9099}</style>`;
    document.getElementById('jt-copy')?.addEventListener('click', () => void copy(JSON.stringify(data, null, 2)));
    document.querySelectorAll<HTMLElement>('.jt-key').forEach(el => el.addEventListener('click', () => void copy(el.dataset.path || '')));
  },
});
