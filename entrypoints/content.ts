export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  runAt: 'document_idle',
  main() {
    if (document.contentType !== 'application/json') return;
    const source = document.body.innerText;
    let data: unknown;
    try { data = JSON.parse(source); } catch { return; }
    const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]!));
    const render = (value: unknown, path: string): string => {
      if (value === null || typeof value !== 'object') return `<span class="jt-primitive">${esc(JSON.stringify(value))}</span>`;
      const entries = Array.isArray(value) ? value.map((v,i) => [String(i),v] as const) : Object.entries(value as Record<string,unknown>);
      const children = entries.map(([k,v]) => { const p = Array.isArray(value) ? `${path}[${k}]` : path ? `${path}.${k}` : k; return `<div class="jt-row"><span class="jt-key" data-path="${esc(p)}">${esc(k)}</span>: ${render(v,p)}</div>`; }).join('');
      return `<details open><summary>${Array.isArray(value)?'数组':'对象'} (${entries.length})</summary><div class="jt-children">${children || '<span class="jt-muted">空</span>'}</div></details>`;
    };
    document.documentElement.innerHTML = `<head><title>JSON Toolkit</title><meta charset="utf-8"></head><body><main class="jt-app"><header><b>◈ JSON Toolkit</b><span>本地 JSON 树形视图 · 点击字段复制 JSONPath</span><button id="jt-copy">复制 JSON</button></header><section>${render(data,'')}</section></main><style>*{box-sizing:border-box}body{margin:0;background:#0d1117;color:#c9d1d9;font:13px/1.6 ui-monospace,SFMono-Regular,Consolas,monospace}.jt-app{max-width:1100px;margin:auto;padding:24px}.jt-app header{display:flex;align-items:center;gap:18px;margin-bottom:20px;padding:12px;border-bottom:1px solid #30363d}.jt-app header b{color:#58a6ff;font-size:16px}.jt-app header span{color:#8b949e;flex:1}.jt-app button{background:#21262d;color:#c9d1d9;border:1px solid #30363d;border-radius:5px;padding:6px 12px;cursor:pointer}details{margin-left:16px}summary{color:#d2a8ff;cursor:pointer}.jt-row{padding-left:12px;border-left:1px solid #21262d}.jt-key{color:#79c0ff;cursor:pointer}.jt-key:hover{text-decoration:underline}.jt-primitive{color:#a5d6ff}.jt-muted{color:#8b949e}</style>`;
    document.getElementById('jt-copy')?.addEventListener('click', () => void navigator.clipboard.writeText(JSON.stringify(data,null,2)));
    document.querySelectorAll<HTMLElement>('.jt-key').forEach(el => el.addEventListener('click', () => void navigator.clipboard.writeText(el.dataset.path || '')));
  },
});
