import { Clock3, QrCode, ShieldCheck } from 'lucide-react'
import { LOGIN_QR_STATUS_VIEW } from '../../constant'
import type { XhsLoginQrCode } from '@/types/xhs-agent'

interface LoginQrCardProps {
  qrCode: XhsLoginQrCode
}

export function LoginQrCard({ qrCode }: LoginQrCardProps) {
  const currentStatus = LOGIN_QR_STATUS_VIEW[qrCode.status]

  return (
    <div className="w-[292px] overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex items-start gap-3 border-b border-border px-4 py-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
          <QrCode className="h-4.5 w-4.5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{qrCode.title ?? '扫码登录小红书'}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {qrCode.description ?? '使用小红书 App 扫描二维码'}
          </p>
        </div>
      </div>
      <div className="flex flex-col items-center px-4 pb-4 pt-4">
        <div className="rounded-lg border border-border bg-white p-2">
          <img src={qrCode.imageSrc} alt="小红书登录二维码" className="h-[164px] w-[164px] object-contain" />
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs">
          <span className={`rounded-full px-2.5 py-1 font-medium ${currentStatus.className}`}>{currentStatus.label}</span>
          {qrCode.expiresInSeconds ? (
            <span className="flex items-center gap-1 text-muted-foreground">
              <Clock3 className="h-3 w-3" />
              {qrCode.expiresInSeconds} 秒有效
            </span>
          ) : null}
        </div>
        <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-muted px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          二维码由当前小红书登录流程生成，请只在本机完成授权。
        </p>
      </div>
    </div>
  )
}
