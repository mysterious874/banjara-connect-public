import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { AuthError, Session, User } from '@supabase/supabase-js'
import { supabase } from '../utils/supabase'
import { userFacingError } from '../utils/userFacingError'
import type { ProfileRecord, ProfileUpdate } from '../types/app'
import { getCached, setCached } from '../utils/performanceCache'
import { unregisterNativePushToken, unregisterPushNotifications } from '../utils/pushNotifications'

declare global { interface Window { ConnectNative?: { getFcmToken: () => string } } }

const profileColumns = 'id,username,display_name,avatar_url,bio,location,is_verified,is_admin'

async function loadOrCreateProfile(user: User): Promise<ProfileRecord> {
  const { data, error } = await supabase.from('profiles').select(profileColumns).eq('id', user.id).maybeSingle()
  if (error) throw error

  const displayBase = user.user_metadata?.display_name ?? user.user_metadata?.full_name ?? 'Banjara member'
  const username = `member-${user.id.slice(0, 8)}`
  const displayName = displayBase || 'Banjara member'
  if (data) {
    const missingFields: Partial<Pick<ProfileRecord, 'username' | 'display_name'>> = {}
    if (!data.username) missingFields.username = username
    if (!data.display_name) missingFields.display_name = displayName
    if (!Object.keys(missingFields).length) return data as ProfileRecord

    const { data: repaired, error: repairError } = await supabase.from('profiles')
      .update(missingFields).eq('id', user.id).select(profileColumns).single()
    if (repairError) throw repairError
    return repaired as ProfileRecord
  }

  const { data: created, error: createError } = await supabase.from('profiles').insert({
    id: user.id,
    username,
    display_name: displayName,
  }).select(profileColumns).single()

  if (!createError && created) return created as ProfileRecord
  if (createError?.code === '23505') {
    const retry = await supabase.from('profiles').select(profileColumns).eq('id', user.id).maybeSingle()
    if (retry.data && !retry.error) return retry.data as ProfileRecord
  }
  throw createError ?? new Error('Could not create your profile.')
}

type AuthContextValue = {
  session: Session | null
  isLoading: boolean
  initializationError: string | null
  profile: ProfileRecord | null
  isProfileLoading: boolean
  profileError: string | null
  onlineUserIds: Set<string>
  activeUserIds: Set<string>
  hideActivityStatus: boolean
  isPrivacySettingsLoading: boolean
  refreshPrivacySettings: () => Promise<boolean>
  refreshProfile: () => Promise<ProfileRecord | null>
  updateProfile: (updates: ProfileUpdate) => Promise<{ data: ProfileRecord | null; error: string | null }>
  signOut: () => Promise<{ error: AuthError | null }>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [initializationError, setInitializationError] = useState<string | null>(null)
  const [profile, setProfile] = useState<ProfileRecord | null>(null)
  const [isProfileLoading, setIsProfileLoading] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set())
  const [activeUserIds, setActiveUserIds] = useState<Set<string>>(new Set())
  const [hideActivityStatus, setHideActivityStatus] = useState(true)
  const [isPrivacySettingsLoading, setIsPrivacySettingsLoading] = useState(true)

  useEffect(() => {
    let active = true
    let receivedAuthEvent = false
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (nextSession?.access_token) {
        void supabase.realtime.setAuth(nextSession.access_token)
      }
      if (active) {
        receivedAuthEvent = true
        setSession(nextSession)
        setIsLoading(false)
        setInitializationError(null)
      }
    })

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (data.session?.access_token) {
        void supabase.realtime.setAuth(data.session.access_token)
      }
      if (!receivedAuthEvent) {
        setSession(data.session)
        setInitializationError(error ? userFacingError(error, 'Could not check your session. Please try again.') : null)
      }
      setIsLoading(false)
    }).catch((error: unknown) => {
      if (!active) return
      setInitializationError(userFacingError(error, 'Could not initialize your session.'))
      setIsLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const user = session?.user

  // The Android WebView exposes only its FCM token. Supabase associates it with
  // the currently authenticated user under the table's owner-only RLS policy.
  useEffect(() => {
    if (!user?.id || !window.ConnectNative) return
    let cancelled = false
    let attempts = 0
    const registerNativeToken = async () => {
      const token = window.ConnectNative?.getFcmToken().trim()
      if (!token || cancelled) return
      const { error } = await supabase.from('native_push_tokens').upsert({
        user_id: user.id,
        token,
        platform: 'android',
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id,token' })
      if (error && !cancelled) console.warn('Could not register native push token:', error.message)
    }
    void registerNativeToken()
    const intervalId = window.setInterval(() => {
      attempts += 1
      if (attempts >= 12) {
        window.clearInterval(intervalId)
        return
      }
      void registerNativeToken()
    }, 2500)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void registerNativeToken()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [user?.id])

  async function refreshPrivacySettings() {
    if (!user?.id) return false
    const { data, error } = await supabase.from('user_privacy_settings')
      .select('hide_activity_status').eq('user_id', user.id).maybeSingle()
    if (error) {
      console.warn('Could not refresh privacy settings:', error)
      setHideActivityStatus(true)
      return false
    }
    if (data) {
      setHideActivityStatus(Boolean(data.hide_activity_status))
      return true
    }
    const { data: created, error: createError } = await supabase.from('user_privacy_settings')
      .upsert({ user_id: user.id, hide_activity_status: false }, { onConflict: 'user_id' })
      .select('hide_activity_status').single()
    if (createError) {
      console.warn('Could not initialize privacy settings:', createError)
      setHideActivityStatus(true)
      return false
    }
    setHideActivityStatus(Boolean(created.hide_activity_status))
    return true
  }

  useEffect(() => {
    let active = true
    if (!user?.id) {
      setHideActivityStatus(false)
      setIsPrivacySettingsLoading(false)
      return () => { active = false }
    }
    setIsPrivacySettingsLoading(true)
    void (async () => {
      const { data, error } = await supabase.from('user_privacy_settings')
        .select('hide_activity_status').eq('user_id', user.id).maybeSingle()
      if (error) {
        if (active) {
          console.warn('Could not load privacy settings:', error)
          setHideActivityStatus(true)
          setIsPrivacySettingsLoading(false)
        }
        return
      }
      if (data) {
        if (active) setHideActivityStatus(Boolean(data.hide_activity_status))
      } else {
        const { data: created, error: createError } = await supabase.from('user_privacy_settings')
          .upsert({ user_id: user.id, hide_activity_status: false }, { onConflict: 'user_id' })
          .select('hide_activity_status').single()
        if (createError) {
          if (active) {
            console.warn('Could not initialize privacy settings:', createError)
            setHideActivityStatus(true)
          }
        } else if (active) {
          setHideActivityStatus(Boolean(created.hide_activity_status))
        }
      }
      if (active) setIsPrivacySettingsLoading(false)
    })()
    return () => { active = false }
  }, [user?.id])

  useEffect(() => {
    if (!user?.id) return
    const channel = supabase.channel(`privacy-settings:${user.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'user_privacy_settings',
        filter: `user_id=eq.${user.id}`,
      }, (payload) => {
        const next = payload.new as { hide_activity_status?: boolean }
        if (typeof next.hide_activity_status === 'boolean') {
          setHideActivityStatus(next.hide_activity_status)
        }
      })
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [user?.id])

  // App-wide presence: internet ON keeps the user online even when the app is backgrounded.
  // The presence payload separately tells us whether the app is currently visible.
  useEffect(() => {
    if (!user?.id || isPrivacySettingsLoading || hideActivityStatus) {
      setOnlineUserIds(new Set())
      setActiveUserIds(new Set())
      return
    }
    const channel = supabase.channel('banjara-app-presence', {
      config: { presence: { key: user.id } },
    })
    let active = true
    const sync = () => {
      if (!active) return
      const state = channel.presenceState() as Record<string, Array<{ userId?: string; inApp?: boolean }>>
      const onlineIds = new Set<string>()
      const activeIds = new Set<string>()
      Object.entries(state).forEach(([key, entries]) => {
        const entry = entries?.[0]
        const id = entry?.userId ?? key
        if (!id) return
        onlineIds.add(id)
        if (entry?.inApp) activeIds.add(id)
      })
      setOnlineUserIds(onlineIds)
      setActiveUserIds(activeIds)
    }
    const track = async () => {
      if (!navigator.onLine) {
        try { await channel.untrack() } catch { /* already disconnected */ }
        return
      }
      try {
        await channel.track({
          userId: user.id,
          inApp: document.visibilityState === 'visible',
          online_at: new Date().toISOString(),
        })
      } catch { /* realtime reconnect handles this */ }
    }
    const handleVisibility = () => { void track() }
    const handleOnline = () => { void track() }
    const handleOffline = () => {
      void channel.untrack()
      setOnlineUserIds((current) => {
        const next = new Set(current)
        next.delete(user.id)
        return next
      })
      setActiveUserIds((current) => {
        const next = new Set(current)
        next.delete(user.id)
        return next
      })
    }
    const handleBeforeUnload = () => { void channel.untrack() }

    channel.on('presence', { event: 'sync' }, sync)
    channel.on('presence', { event: 'join' }, sync)
    channel.on('presence', { event: 'leave' }, sync)

    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') await track()
    })
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    window.addEventListener('beforeunload', handleBeforeUnload)

    return () => {
      active = false
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('beforeunload', handleBeforeUnload)
      void channel.untrack()
      void supabase.removeChannel(channel)
      setOnlineUserIds(new Set())
      setActiveUserIds(new Set())
    }
  }, [user?.id, hideActivityStatus, isPrivacySettingsLoading])

  useEffect(() => {
    let active = true
    if (!user) {
      setProfile(null)
      setProfileError(null)
      setIsProfileLoading(false)
      return () => { active = false }
    }

    const cachedProfile = getCached<ProfileRecord>(`current-profile:${user.id}`)
    if (cachedProfile) setProfile(cachedProfile)
    setProfileError(null)
    setIsProfileLoading(!cachedProfile)
    loadOrCreateProfile(user).then((nextProfile) => {
      if (active) {
        setProfile(nextProfile)
        setCached(`current-profile:${user.id}`, nextProfile, 120_000)
        setCached('current-profile', nextProfile, 120_000)
      }
    }).catch((error: unknown) => {
      if (active) setProfileError(userFacingError(error, 'Could not load your profile.'))
    }).finally(() => {
      if (active) setIsProfileLoading(false)
    })

    return () => { active = false }
  }, [user?.id])

  async function refreshProfile() {
    if (!user) return null
    setIsProfileLoading(true)
    setProfileError(null)
    try {
      const nextProfile = await loadOrCreateProfile(user)
      setProfile(nextProfile)
      return nextProfile
    } catch (error) {
      setProfileError(userFacingError(error, 'Could not load your profile.'))
      return null
    } finally {
      setIsProfileLoading(false)
    }
  }

  async function updateProfile(updates: ProfileUpdate) {
    if (!user) return { data: null, error: 'You must be signed in to update your profile.' }
    setIsProfileLoading(true)
    setProfileError(null)
    try {
      const { data, error } = await supabase.from('profiles').update(updates).eq('id', user.id).select(profileColumns).single()
      if (error) {
        const message = userFacingError(error, 'Could not update your profile.')
        setProfileError(message)
        return { data: null, error: message }
      }
      const nextProfile = data as ProfileRecord
      setProfile(nextProfile)
      return { data: nextProfile, error: null }
    } catch (error) {
      const message = userFacingError(error, 'Could not update your profile.')
      setProfileError(message)
      return { data: null, error: message }
    } finally {
      setIsProfileLoading(false)
    }
  }

  async function signOut() {
    // Push cleanup is best-effort. A stale subscription must never trap the user
    // in an active session when the network or push endpoint is unavailable.
    try {
      await unregisterNativePushToken(user?.id ?? '')
    } catch (error) {
      console.warn('Could not unregister native push token during sign-out:', error)
    }
    try {
      await unregisterPushNotifications()
    } catch (error) {
      console.warn('Could not unregister push notifications during sign-out:', error)
    }
    return supabase.auth.signOut()
  }

  return <AuthContext.Provider value={{ session, isLoading, initializationError, profile, isProfileLoading, profileError, onlineUserIds, activeUserIds, hideActivityStatus, isPrivacySettingsLoading, refreshPrivacySettings, refreshProfile, updateProfile, signOut }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider.')
  return context
}
