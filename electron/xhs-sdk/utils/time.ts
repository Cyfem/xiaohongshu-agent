/** 将二维码等待时长转换为外部展示使用的分钟和秒字符串。 */
export function formatTimeout(timeoutMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(timeoutMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m${seconds}s`;
}
