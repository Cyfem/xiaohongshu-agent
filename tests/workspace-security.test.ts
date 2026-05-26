import { describe, expect, it } from 'vitest'
import type { Cookie } from 'playwright'
import { DEFAULT_AGENT_CONFIG, type TaskEvent, type XhsLoginQrStatus } from '../src/shared/types.js'
import {
  expirePendingLoginQrEvents,
  patchTaskEvents,
  persistConfigSnapshot,
  persistCookieSnapshot,
  type SecretCodec,
} from '../electron/workspace-service.js'

const unavailableSecrets: SecretCodec = {
  available: () => false,
  encrypt: () => undefined,
  decrypt: () => undefined,
}

const throwingSecrets: SecretCodec = {
  available: () => true,
  encrypt: () => undefined,
  decrypt: () => undefined,
}

const encryptingSecrets: SecretCodec = {
  available: () => true,
  encrypt: (value) => `encrypted:${value}`,
  decrypt: (value) => value.replace(/^encrypted:/, ''),
}

const cookie: Cookie = {
  name: 'web_session',
  value: 'cookie-secret',
  domain: '.xiaohongshu.com',
  path: '/',
  expires: -1,
  httpOnly: true,
  secure: true,
  sameSite: 'Lax',
}

describe('workspace security persistence', () => {
  it('warns and omits API key when secure storage cannot encrypt a config snapshot', () => {
    const result = persistConfigSnapshot(
      {
        ...DEFAULT_AGENT_CONFIG,
        apiKey: 'ark-secret',
      },
      unavailableSecrets,
    )

    expect(result.warnings).toHaveLength(1)
    expect(JSON.stringify(result.config)).not.toContain('ark-secret')
    expect(result.config.encryptedApiKey).toBeUndefined()
  })

  it('does not warn when there is no API key to persist', () => {
    const result = persistConfigSnapshot(DEFAULT_AGENT_CONFIG, throwingSecrets)

    expect(result.warnings).toEqual([])
    expect(result.config.encryptedApiKey).toBeUndefined()
  })

  it('clears old XHS cookie ciphertext and warns when non-empty cookies cannot be encrypted', () => {
    const result = persistCookieSnapshot([cookie], unavailableSecrets)

    expect(result).toEqual({
      shouldClear: true,
      shouldWarn: true,
    })
  })

  it('clears XHS cookie ciphertext without warning when the SDK has no cookies', () => {
    const result = persistCookieSnapshot([], unavailableSecrets)

    expect(result).toEqual({
      shouldClear: true,
      shouldWarn: false,
    })
  })

  it('persists new encrypted XHS cookies without clearing or warning when encryption succeeds', () => {
    const result = persistCookieSnapshot([cookie], encryptingSecrets)

    expect(result.shouldClear).toBe(false)
    expect(result.shouldWarn).toBe(false)
    expect(result.encryptedXhsCookies).toContain('encrypted:')
    expect(result.encryptedXhsCookies).toContain('web_session')
  })
})

describe('workspace runtime event patching', () => {
  function qrEvent(status: XhsLoginQrStatus = 'waiting', overrides: Partial<TaskEvent> = {}): TaskEvent {
    const xhsLoginQr = {
      imageSrc: 'data:image/png;base64,abc',
      status,
      title: 'QR',
      description: `${status} description`,
      expiresInSeconds: 120,
      ...overrides.xhsLoginQr,
    }

    return {
      eventId: 'qr-event',
      taskId: 'task-1',
      role: 'assistant',
      text: 'scan',
      status: 'running',
      timestamp: '12:00',
      ...overrides,
      xhsLoginQr,
    }
  }

  it('patches QR status without dropping existing QR display fields', () => {
    const [patched] = patchTaskEvents([qrEvent()], 'qr-event', {
      xhsLoginQr: {
        status: 'confirmed',
        description: 'done',
      },
    })

    expect(patched.xhsLoginQr).toEqual({
      imageSrc: 'data:image/png;base64,abc',
      status: 'confirmed',
      title: 'QR',
      description: 'done',
      expiresInSeconds: 120,
    })
  })

  it('leaves other events unchanged when patching a QR event', () => {
    const other = qrEvent('waiting', { eventId: 'other-event' })
    const qr = qrEvent()

    const patched = patchTaskEvents([other, qr], 'qr-event', {
      xhsLoginQr: { status: 'expired' },
    })

    expect(patched[0]).toBe(other)
    expect(patched[1].xhsLoginQr?.status).toBe('expired')
  })

  it('expires only pending QR events and preserves display fields', () => {
    const waiting = qrEvent('waiting', { eventId: 'waiting-event' })
    const scanned = qrEvent('scanned', { eventId: 'scanned-event' })
    const confirmed = qrEvent('confirmed', { eventId: 'confirmed-event' })
    const expired = qrEvent('expired', { eventId: 'expired-event' })
    const plain: TaskEvent = {
      eventId: 'plain-event',
      taskId: 'task-1',
      role: 'system',
      text: 'plain',
      status: 'done',
      timestamp: '12:01',
    }

    const patched = expirePendingLoginQrEvents([waiting, scanned, confirmed, expired, plain])

    expect(patched[0].xhsLoginQr).toEqual({
      imageSrc: 'data:image/png;base64,abc',
      status: 'expired',
      title: 'QR',
      description: '该二维码已失效，如需登录请重新获取二维码。',
      expiresInSeconds: 120,
    })
    expect(patched[1].xhsLoginQr?.status).toBe('expired')
    expect(patched[1].xhsLoginQr?.imageSrc).toBe('data:image/png;base64,abc')
    expect(patched[2]).toBe(confirmed)
    expect(patched[3]).toBe(expired)
    expect(patched[4]).toBe(plain)
  })
})
