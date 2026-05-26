/** 将任意捕获值转换为适合记录到日志或测试结果的错误文本。 */
export function formatError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
