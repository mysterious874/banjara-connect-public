import { NavLink, useLocation } from 'react-router-dom'
import { Bell, Clapperboard, Compass, House, MessageCircle, Search, Send, Settings, UserRound, Users } from 'lucide-react'
import { BrandLockup } from './brand'
import { Avatar } from './ui'
import { useAuth } from '../hooks/AuthProvider'
import { useEffect, useState } from 'react'
import { loadUnreadNotificationCount } from '../utils/notificationData'
import { subscribeToPostgresChanges } from '../utils/realtimeData'
import { loadUnreadChatCount } from '../utils/chatData'

const desktopItems = [
  { to: '/home', label: 'Home', icon: House },
  { to: '/chat', label: 'Chats', icon: MessageCircle },
  { to: '/connect', label: 'Connect', icon: Compass },
  { to: '/community', label: 'Community', icon: Users },
  { to: '/notifications', label: 'Alerts', icon: Bell },
  { to: '/profile', label: 'Profile', icon: UserRound },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const mobileItems = [
  { to: '/home', label: 'Home', icon: House },
  { to: '/reels', label: 'Reels', icon: Clapperboard },
  { to: '/chat', label: 'Messages', icon: Send },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/profile', label: 'Profile', icon: UserRound },
]

export function useUnreadChatCount(sessionUserId: string | undefined, enabled = true) {
  const [count, setCount] = useState(0)

  useEffect(() => {
    let active = true
    if (!enabled || !sessionUserId) {
      setCount(0)
      return () => { active = false }
    }

    const refresh = async () => {
      try {
        const next = await loadUnreadChatCount()
        if (active) setCount(next)
      } catch (error) {
        if (active) console.error('Could not refresh unread chat count:', error)
      }
    }

    void refresh()
    const unsubscribeMessages = subscribeToPostgresChanges({
      topic: `chat-badge-messages:${sessionUserId}`,
      event: 'INSERT',
      table: 'messages',
    }, () => { void refresh() })
    const unsubscribeReads = subscribeToPostgresChanges({
      topic: `chat-badge-reads:${sessionUserId}`,
      event: '*',
      table: 'message_reads',
      filter: `user_id=eq.${sessionUserId}`,
    }, () => { void refresh() })

    return () => {
      active = false
      unsubscribeMessages()
      unsubscribeReads()
    }
  }, [enabled, sessionUserId])

  return count
}

export function Header() {
  const { profile, session } = useAuth()
  const name = profile?.display_name || profile?.username || 'Your profile'
  const [unreadCount, setUnreadCount] = useState(0)
  useEffect(() => {
    let active = true
    if (!session?.user.id) {
      setUnreadCount(0)
      return () => { active = false }
    }

    const refresh = async () => {
      try {
        const count = await loadUnreadNotificationCount()
        if (active) setUnreadCount(count)
      } catch (error) {
        if (active) console.error('Could not refresh unread notification count:', error)
      }
    }

    void refresh()
    const unsubscribe = subscribeToPostgresChanges({
      topic: `notifications-badge:${session.user.id}`,
      event: '*',
      table: 'notifications',
      filter: `user_id=eq.${session.user.id}`,
    }, () => { void refresh() })

    return () => {
      active = false
      unsubscribe()
    }
  }, [session?.user.id])

  const badge = unreadCount > 99 ? '99+' : String(unreadCount)

  return <header className="topbar"><div className="topbar__inner"><BrandLockup /><div className="topbar__actions"><NavLink to="/notifications" className="icon-button topbar__notice" aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}><Bell size={19} />{unreadCount > 0 && <span className="notification-badge">{badge}</span>}</NavLink><NavLink to="/profile" className="topbar__avatar" aria-label="Your profile"><Avatar name={name} image={profile?.avatar_url ?? undefined} size="small" /></NavLink></div></div></header>
}

function isActiveRoute(pathname: string, to: string) {
  return pathname === to || (to === '/chat' && pathname.startsWith('/chat/')) || (to === '/profile' && pathname.startsWith('/profile')) || (to === '/settings' && pathname.startsWith('/settings'))
}

export function DesktopNavigation({ unreadChatCount }: { unreadChatCount: number }) {
  const { pathname } = useLocation()
  return <nav className="desktop-nav" aria-label="Main navigation">{desktopItems.map(({ to, label, icon: Icon }) => {
    const active = isActiveRoute(pathname, to)
    return <NavLink key={to} to={to} aria-current={active ? 'page' : undefined} className={`desktop-nav__item${active ? ' is-active' : ''}`}><span className="nav-icon-wrap"><Icon size={16} />{to === '/chat' && unreadChatCount > 0 && <span className="nav-badge">{unreadChatCount > 99 ? '99+' : unreadChatCount}</span>}</span><span>{label}</span></NavLink>
  })}</nav>
}

export function BottomNavigation({ unreadChatCount }: { unreadChatCount: number }) {
  const location = useLocation()
  return <nav className="bottom-nav" aria-label="Main navigation">
    {mobileItems.map(({ to, label, icon: Icon }) => {
      const active = isActiveRoute(location.pathname, to)
      const unread = to === '/chat' && unreadChatCount > 0
      return <NavLink
        key={to}
        to={to}
        aria-label={unread ? `${label}, ${unreadChatCount} unread` : label}
        aria-current={active ? 'page' : undefined}
        className={`bottom-nav__item${active ? ' is-active' : ''}`}
      >
        <span className="bottom-nav__icon nav-icon-wrap">
          <Icon size={24} strokeWidth={active ? 2.35 : 1.9} />
          {unread && <span className="nav-badge">{unreadChatCount > 99 ? '99+' : unreadChatCount}</span>}
        </span>
      </NavLink>
    })}
  </nav>
}
