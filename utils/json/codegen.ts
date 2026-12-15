import { parseJson, type JsonValue } from './basic';

export type Language = 'typescript' | 'go' | 'python';

const pascal = (s: string) => {
  const out = s.replace(/(^|[^a-zA-Z0-9])([a-zA-Z0-9])/g, (_, __, c: string) => c.toUpperCase()).replace(/[^a-zA-Z0-9]/g, '') || 'Field';
  return /^\d/.test(out) ? `Field${out}` : out;
};

const PY_KEYWORDS = new Set(['False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield', 'match', 'case']);

function pythonField(key: string): { name: string; alias: boolean } {
  let name = key.replace(/[^A-Za-z0-9_]/g, '_');
  if (!name || /^\d/.test(name) || PY_KEYWORDS.has(name)) name = `_${name || 'field'}`;
  return { name, alias: name !== key };
}

/** 在已占用集合内去重，返回一个不冲突的名称 */
function dedupe(base: string, used: Set<string>): string {
  let name = base, i = 2;
  while (used.has(name)) name = `${base}${i++}`;
  used.add(name);
  return name;
}

/** 结构签名：键名排序后序列化，用于识别可复用的同形对象 */
const canonical = (v: JsonValue): string => {
  if (v === null) return 'null';
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (typeof v === 'object') return `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${canonical(v[k]!)}`).join(',')}}`;
  return typeof v;
};

interface Field {
  key: string;
  child: JsonValue;
  optional: boolean;
}

export function toCode(input: string, lang: Language, rootName = 'Root'): string {
  const data = parseJson(input);
  const decls: string[] = [];
  const usedTypes = new Set<string>();
  const shapeCache = new Map<string, string>();
  const tick = String.fromCharCode(96);

  const primitive = (v: JsonValue): string => {
    if (v === null) return lang === 'typescript' ? 'null' : lang === 'go' ? 'any' : 'Any | None';
    if (typeof v === 'string') return lang === 'go' ? 'string' : lang === 'python' ? 'str' : 'string';
    if (typeof v === 'boolean') return lang === 'go' ? 'bool' : lang === 'python' ? 'bool' : 'boolean';
    return lang === 'go' ? 'float64' : lang === 'python' ? 'float' : 'number';
  };

  const emitObject = (fields: Field[], name: string, shapeKey: string): string => {
    const cached = shapeCache.get(shapeKey);
    if (cached) return cached;
    const typeName = dedupe(pascal(name), usedTypes);
    shapeCache.set(shapeKey, typeName);
    const usedFields = new Set<string>();
    const lines = fields.map(({ key, child, optional }) => {
      const childType = typeExpr(child, key);
      if (lang === 'typescript') return `  ${JSON.stringify(key)}${optional ? '?' : ''}: ${childType};`;
      if (lang === 'go') {
        const tag = optional ? `json:"${key},omitempty"` : `json:"${key}"`;
        return `  ${dedupe(pascal(key), usedFields)} ${childType} ${tick}${tag}${tick}`;
      }
      const { name: ident, alias } = pythonField(key);
      const field = dedupe(ident, usedFields);
      const suffix = optional ? ' | None = None' : (alias || field !== ident ? ` = Field(alias=${JSON.stringify(key)})` : '');
      return `    ${field}: ${childType}${suffix}`;
    });
    if (lang === 'typescript') decls.push(`interface ${typeName} {\n${lines.join('\n')}\n}`);
    else if (lang === 'go') decls.push(fields.length ? `type ${typeName} struct {\n${lines.join('\n')}\n}` : `type ${typeName} struct {}`);
    else decls.push(`class ${typeName}(BaseModel):\n${lines.join('\n') || '    pass'}`);
    return typeName;
  };

  const typeExpr = (v: JsonValue, name: string): string => {
    if (v === null || typeof v !== 'object') return primitive(v);
    if (Array.isArray(v)) {
      if (!v.length) return lang === 'go' ? '[]any' : lang === 'python' ? 'list[Any]' : 'unknown[]';
      // 数组元素全为对象：合并兄弟键集，缺失键标记为可选
      const objs = v.filter((x): x is Record<string, JsonValue> => x !== null && typeof x === 'object' && !Array.isArray(x));
      if (objs.length === v.length) {
        const keySets = objs.map(o => Object.keys(o));
        const allKeys = [...new Set(keySets.flat())];
        const optional = new Set(allKeys.filter(k => keySets.some(ks => !ks.includes(k))));
        const fields: Field[] = allKeys.map(k => {
          const owner = objs.find(o => k in o)!;
          return { key: k, child: owner[k] ?? null, optional: optional.has(k) };
        });
        return emitObject(fields, name, `arr:${allKeys.sort().join(',')}`);
      }
      const parts = [...new Set(v.map(item => typeExpr(item, name)))];
      if (parts.length > 1) return lang === 'go' ? '[]any' : lang === 'python' ? 'list[Any]' : `(${parts.join(' | ')})[]`;
      const item = parts[0]!;
      return lang === 'go' ? `[]${item}` : lang === 'python' ? `list[${item}]` : `${item}[]`;
    }
    const fields: Field[] = Object.entries(v).map(([k, child]) => ({ key: k, child: child as JsonValue, optional: false }));
    return emitObject(fields, name, canonical(v));
  };

  const rootType = typeExpr(data, rootName);
  if (!decls.length) {
    const alias = pascal(rootName);
    decls.push(lang === 'typescript' ? `type ${alias} = ${rootType};` : lang === 'go' ? `type ${alias} = ${rootType}` : `${alias} = ${rootType}`);
  }
  const header = lang === 'typescript' ? '/** Generated locally from JSON */'
    : lang === 'go' ? '// Generated locally from JSON\npackage main'
      : '# Generated locally from JSON\nfrom pydantic import BaseModel, Field\nfrom typing import Any';
  return `${header}\n\n${decls.join('\n\n')}\n`;
}
