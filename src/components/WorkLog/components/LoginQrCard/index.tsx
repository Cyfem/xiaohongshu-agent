import clsx from 'clsx'
import { Clock3, QrCode, ShieldCheck } from 'lucide-react'
import { LOGIN_QR_STATUS_VIEW } from '../../constant'
import type { XhsLoginQrCode } from '@/types/xhs-agent'
import styles from './style.module.css'

interface LoginQrCardProps {
  qrCode: XhsLoginQrCode
}

/** 展示 Agent 登录小红书时生成的二维码和当前扫码状态。 */
export function LoginQrCard({ qrCode }: LoginQrCardProps) {
  const currentStatus = LOGIN_QR_STATUS_VIEW[qrCode.status]

  return (
    <div className={styles.loginQrCard}>
      <div className={styles.header}>
        <div className={styles.iconBox}>
          <QrCode className={styles.qrIcon} />
        </div>
        <div className={styles.headerCopy}>
          <p className={styles.title}>{qrCode.title ?? '扫码登录小红书'}</p>
          <p className={styles.description}>
            {qrCode.description ?? '使用小红书 App 扫描二维码'}
          </p>
        </div>
      </div>
      <div className={styles.body}>
        <div className={styles.imageFrame}>
          <img src={qrCode.imageSrc} alt="小红书登录二维码" className={styles.image} />
        </div>
        <div className={styles.statusRow}>
          <span
            className={clsx(
              styles.status,
              styles[qrCode.status],
            )}
          >
            {currentStatus.label}
          </span>
          {qrCode.expiresInSeconds ? (
            <span className={styles.expires}>
              <Clock3 className={styles.clockIcon} />
              {qrCode.expiresInSeconds} 秒有效
            </span>
          ) : null}
        </div>
        <p className={styles.safetyNote}>
          <ShieldCheck className={styles.shieldIcon} />
          二维码由当前小红书登录流程生成，请只在本机完成授权。
        </p>
      </div>
    </div>
  )
}
