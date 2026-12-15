/** 触发浏览器下载；延迟回收 ObjectURL，避免下载尚未开始就被释放 */
export function saveFile(text: string, name: string, type = 'text/plain'): void {
  const a = document.createElement('a');
  const url = URL.createObjectURL(new Blob([text], { type }));
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
