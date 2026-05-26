/** 动态页面数据和 SDK 请求校验时使用的普通对象类型。 */
export type UnknownRecord = Record<string, unknown>;

/** 判断未知值是否可以按键读取，数组由调用方按业务需要额外排除。 */
export function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null;
}
