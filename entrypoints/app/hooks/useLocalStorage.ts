import { useEffect, useState } from 'react';

/** 把 UI 偏好持久化到扩展页 localStorage，刷新后保留；不申请 storage 权限 */
export function useLocalStorage<T>(key: string, initial: T): [T, (v: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // 存储不可用时静默忽略
    }
  }, [key, value]);
  return [value, setValue];
}
