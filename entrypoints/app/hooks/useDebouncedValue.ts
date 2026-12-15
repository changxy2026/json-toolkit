import { useEffect, useState } from 'react';

/** 值延迟更新：输入过程中保持最新值，停止输入 delay 毫秒后再同步 */
export function useDebouncedValue<T>(value: T, delay = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
