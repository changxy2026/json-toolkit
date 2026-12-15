// 兼容入口：纯函数已拆分到 utils/json/ 下的 basic / lines / codegen / query 模块
export {
  parseJson, describeParseError, repairJson, formatJson, minifyJson, unescapeJson, escapeJson, countNodes, collectCollapsiblePaths,
  toLines, toCode, queryJson, queryJsonValue, toCsv,
  type JsonValue, type JsonLine, type JsonLineKind, type Language,
} from './json/index';
