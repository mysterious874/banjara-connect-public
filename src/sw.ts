/// <reference lib="webworker" />

import { clientsClaim } from 'workbox-core'
import { precacheAndRoute } from 'workbox-precaching'

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<unknown>
}

clientsClaim()

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') void self.skipWaiting()
})

precacheAndRoute(self.__WB_MANIFEST)

type ConnectPushPayload = {
  title?: string
  body?: string
  url?: string
  icon?: string
  badge?: string
  tag?: string
  type?: string
  call_type?: string
  event_id?: string
}

self.addEventListener('push', (event) => {
  if (!event.data) return
  let data: ConnectPushPayload = {}
  try { data = event.data.json() } catch { data = { body: event.data.text() } }

  const title = data.title || 'Connect'
  const isIncomingCall = data.type === 'incoming_call'
  const callId = data.event_id
  const options: NotificationOptions & {
    renotify?: boolean
    vibrate?: number[]
    actions?: Array<{ action: string; title: string }>
  } = {
    body: data.body || 'You have a new notification.',
    icon: data.icon || '/banjara-mark.svg',
    badge: data.badge || '/banjara-mark.svg',
    data: {
      url: data.url || '/notifications',
      type: data.type || 'activity',
      event_id: callId || '',
    },
    tag: data.tag || undefined,
    renotify: Boolean(data.tag),
    ...(isIncomingCall ? {
      requireInteraction: true,
      vibrate: [900, 350, 900, 350, 1400],
      actions: [
        { action: 'answer', title: 'Answer' },
        { action: 'reject', title: 'Decline' },
      ],
    } : {}),
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  const notificationData = event.notification.data as { url?: string; type?: string; event_id?: string } | undefined
  event.notification.close()

  let requestedUrl = new URL((notificationData?.url || '/notifications') as string, self.location.origin)
  if (notificationData?.type === 'incoming_call' && notificationData.event_id &&
      (event.action === 'answer' || event.action === 'reject')) {
    requestedUrl = new URL('/calls', self.location.origin)
    requestedUrl.searchParams.set('incomingCall', notificationData.event_id)
    requestedUrl.searchParams.set('callAction', event.action)
  }
  const url = requestedUrl.origin === self.location.origin
    ? requestedUrl.href
    : new URL('/notifications', self.location.origin).href

  event.waitUntil((async () => {
    const windowClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of windowClients) {
      if ('focus' in client) {
        await client.focus()
        if ('navigate' in client) await client.navigate(url)
        return
      }
    }
    await self.clients.openWindow(url)
  })())
})
