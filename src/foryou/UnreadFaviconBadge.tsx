import {useEffect} from 'react'

import {useUnreadNotifications} from '#/state/queries/notifications/unread'
import {useSession} from '#/state/session'

type NavigatorWithBadge = Navigator & {
  setAppBadge?: (count?: number) => Promise<void>
  clearAppBadge?: () => Promise<void>
}

function parseUnreadCount(numUnread: string): number {
  if (!numUnread) return 0
  if (numUnread === '30+') return 30
  return parseInt(numUnread, 10) || 1
}

export function UnreadFaviconBadge() {
  const {hasSession} = useSession()
  const numUnread = useUnreadNotifications()
  const hasUnread = hasSession && Boolean(numUnread)

  useEffect(() => {
    if (typeof document === 'undefined') return

    const links = document.querySelectorAll<HTMLLinkElement>(
      'link[rel="icon"], link[rel="shortcut icon"]',
    )
    links.forEach(link => {
      const sizes = link.getAttribute('sizes') || ''
      if (sizes === '16x16') {
        link.href = hasUnread
          ? '/favicon-16x16-unread.png'
          : '/favicon-16x16.png'
      } else {
        link.href = hasUnread
          ? '/favicon-32x32-unread.png'
          : '/favicon-32x32.png'
      }
    })

    const nav =
      typeof navigator !== 'undefined'
        ? (navigator as NavigatorWithBadge)
        : undefined
    if (nav) {
      if (hasUnread) {
        const count = parseUnreadCount(numUnread)
        void nav.setAppBadge?.(count).catch(() => {})
      } else {
        void nav.clearAppBadge?.().catch(() => {})
      }
    }
  }, [hasUnread, numUnread])

  return null
}
