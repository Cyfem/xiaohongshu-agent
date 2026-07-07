import type { XhsLoginQrStatus } from '@/types/xhs-agent'

// Visual labels and classes for each XHS login QR code status.
export const LOGIN_QR_STATUS_VIEW = {
  waiting: { label: '等待扫码', className: 'bg-brand-soft text-brand' },
  scanned: { label: '已扫码，请确认', className: 'bg-[#eaf4ff] text-[#2665b5]' },
  confirmed: { label: '登录成功', className: 'bg-[#e8f7f1] text-[#148052]' },
  expired: { label: '二维码已失效', className: 'bg-muted text-muted-foreground' },
} satisfies Record<XhsLoginQrStatus, { label: string; className: string }>
