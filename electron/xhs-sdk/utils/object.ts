import { isRecord } from "./guards.js";

/** 沿给定字段路径安全读取动态页面状态，路径断开时返回 `undefined`。 */
export function readPath(source: unknown, path: readonly string[]): unknown {
  return path.reduce<unknown>((cursor, segment) => {
    if (!isRecord(cursor)) {
      return undefined;
    }
    return cursor[segment];
  }, source);
}
