import type { XhsLoginQrStatus } from '@/types/xhs-agent'

// Visual labels and classes for each XHS login QR code status.
export const LOGIN_QR_STATUS_VIEW = {
  waiting: { label: '等待扫码' },
  scanned: { label: '已扫码，请确认' },
  confirmed: { label: '登录成功' },
  expired: { label: '二维码已失效' },
} satisfies Record<XhsLoginQrStatus, { label: string }>
