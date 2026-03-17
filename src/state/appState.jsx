import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AppStateContext } from './appStateContext.js'
import { supabase, hasSupabaseEnv } from '../lib/supabaseClient.js'
import { decryptMessage } from '../lib/encrypt.js'

const STORAGE_PROFILE_KEY = 'noirsignal.profile'
const LOBBY_CHANNEL = 'noirsignal:lobby'
const IDENTITY_EXISTS_RPC = 'secret_messaging_app_identity_exists'
const IDENTITY_VERIFY_RPC = 'secret_messaging_app_verify_identity'
const IDENTITY_CREATE_RPC = 'secret_messaging_app_create_identity'
const IDENTITY_TOUCH_RPC = 'secret_messaging_app_touch_identity'

function normalizeNameKey(displayName) {
  return (displayName ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
}

function safeParseJson(value) {
  if (!value) return null
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

function computeConnectionQuality(recentDisconnects) {
  if (recentDisconnects >= 4) return 'poor'
  if (recentDisconnects >= 2) return 'unstable'
  return 'stable'
}

export default function AppStateProvider({ children }) {
  const [me, setMe] = useState(null)
  const [partner, setPartner] = useState(null)

  const lobbyChannelRef = useRef(null)
  const myClientIdRef = useRef(null)
  const myJoinedAtRef = useRef(null)
  const connectAbortRef = useRef({ aborted: false })
  const reconnectInFlightRef = useRef(false)
  const reconnectAttemptRef = useRef(0)
  const sessionSecretRef = useRef({ nameKey: '', secretKey: '' })

  const [connection, setConnection] = useState({
    status: 'idle',
    quality: 'stable',
    message: '',
    lastChangeAt: Date.now(),
    recentDisconnects: 0,
  })

  const [onlineUsers, setOnlineUsers] = useState([])
  const [conversations, setConversations] = useState([])
  const [authError, setAuthError] = useState('')
  const [forcedLogout, setForcedLogout] = useState('')

  const canUseSupabase = useMemo(() => hasSupabaseEnv() && Boolean(supabase), [])

  const persistIdentityIfEligible = useCallback(
    (nameKey) => {
      if (!me) return
      if (!nameKey || nameKey !== me.nameKey) return
      const existing = safeParseJson(localStorage.getItem(STORAGE_PROFILE_KEY))
      if (existing?.nameKey === me.nameKey) return
      localStorage.setItem(
        STORAGE_PROFILE_KEY,
        JSON.stringify({
          displayName: me.displayName,
          nameKey: me.nameKey,
          avatarUrl: me.avatarUrl ?? '',
        }),
      )
    },
    [me],
  )

  const updateOnlineFromPresence = useCallback(() => {
    const ch = lobbyChannelRef.current
    if (!ch) {
      setOnlineUsers([])
      return
    }
    const state = ch.presenceState()
    const flattened = Object.entries(state).flatMap(([nameKey, metas]) =>
      metas.map((m) => ({
        nameKey,
        displayName: m.displayName ?? nameKey,
        avatarUrl: m.avatarUrl ?? '',
        clientId: m.clientId ?? '',
        joinedAt: m.joinedAt ?? 0,
      })),
    )

    const byKey = new Map()
    for (const entry of flattened) {
      const prev = byKey.get(entry.nameKey)
      if (!prev) {
        byKey.set(entry.nameKey, entry)
        continue
      }
      if (entry.joinedAt < prev.joinedAt) byKey.set(entry.nameKey, entry)
      else if (entry.joinedAt === prev.joinedAt && entry.clientId < prev.clientId) byKey.set(entry.nameKey, entry)
    }

    setOnlineUsers(Array.from(byKey.values()).sort((a, b) => a.displayName.localeCompare(b.displayName)))
  }, [])

  const disconnect = useCallback(
    async (reason = '') => {
      connectAbortRef.current.aborted = true
      setConnection((c) => ({
        ...c,
        status: 'idle',
        message: reason || c.message,
        lastChangeAt: Date.now(),
      }))
      setOnlineUsers([])
      setPartner(null)
      if (lobbyChannelRef.current) {
        const ch = lobbyChannelRef.current
        lobbyChannelRef.current = null
        try {
          await ch.unsubscribe()
        } catch {
          // ignore
        }
      }
      setMe(null)
      sessionSecretRef.current = { nameKey: '', secretKey: '' }
    },
    [setMe],
  )

  const refreshConversations = useCallback(async () => {
    if (!canUseSupabase) return
    if (!me?.nameKey) return
    const { data, error } = await supabase
      .from('secret_messaging_app_messages')
      .select('id,sender,receiver,encrypted_message,qkd_key,created_at')
      .or(`sender.eq.${me.nameKey},receiver.eq.${me.nameKey}`)
      .order('created_at', { ascending: false })
      .limit(250)
    if (error) return

    const latestByPeer = new Map()
    for (const row of data ?? []) {
      const isSender = row.sender === me.nameKey
      const peerKey = isSender ? row.receiver : row.sender
      if (!peerKey) continue
      if (latestByPeer.has(peerKey)) continue
      latestByPeer.set(peerKey, row)
    }

    const items = Array.from(latestByPeer.entries()).map(([peerKey, row]) => {
      let preview = 'Encrypted message'
      try {
        preview = decryptMessage(row.encrypted_message, row.qkd_key)
      } catch {
        preview = 'Encrypted message'
      }
      return {
        conversationId: [me.nameKey, peerKey].sort().join('|'),
        peerKey,
        peerName: peerKey,
        peerAvatarUrl: '',
        lastMessage: (preview ?? '').toString(),
        lastAt: row.created_at,
      }
    })
    setConversations(items.sort((a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime()))
    if (items.length > 0) persistIdentityIfEligible(me.nameKey)
  }, [canUseSupabase, me?.nameKey, persistIdentityIfEligible])

  const connect = useCallback(
    async ({ displayName, avatarUrl, secretKey }) => {
      setAuthError('')
      setForcedLogout('')
      connectAbortRef.current.aborted = false

      if (!canUseSupabase) {
        setConnection((c) => ({
          ...c,
          status: 'error',
          message: 'Missing Supabase env (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).',
          lastChangeAt: Date.now(),
        }))
        return false
      }

      const cleanDisplayName = (displayName ?? '').trim().replace(/\s+/g, ' ')
      const nameKey = normalizeNameKey(cleanDisplayName)
      const cleanAvatar = (avatarUrl ?? '').trim()

      if (nameKey.length < 2) {
        setAuthError('Display name must be at least 2 characters.')
        return false
      }

      const rawSecret = (secretKey ?? '').trim()
      const sessionSecret = sessionSecretRef.current.nameKey === nameKey ? sessionSecretRef.current.secretKey : ''
      const effectiveSecret = rawSecret || sessionSecret

      const clientId =
        typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(16).slice(2)
      myClientIdRef.current = clientId
      myJoinedAtRef.current = Date.now()

      setConnection((c) => ({
        ...c,
        status: navigator.onLine ? 'connecting' : 'offline',
        message: navigator.onLine ? 'Connecting…' : 'Offline',
        lastChangeAt: Date.now(),
      }))

      const stored = { displayName: cleanDisplayName, nameKey, avatarUrl: cleanAvatar }
      const persisted = safeParseJson(localStorage.getItem(STORAGE_PROFILE_KEY))
      const isSameDeviceIdentity = persisted?.nameKey === nameKey

      const { data: identityExistsData, error: identityExistsError } = await supabase.rpc(IDENTITY_EXISTS_RPC, {
        p_name_key: nameKey,
      })

      if (identityExistsError) {
        setConnection((c) => ({ ...c, status: 'idle', message: '', lastChangeAt: Date.now() }))
        setAuthError('Unable to verify identity right now. Try again.')
        return false
      }

      const identityExists = Boolean(identityExistsData)

      const { data: existingMessages, error: messageCheckError } = await supabase
        .from('secret_messaging_app_messages')
        .select('id')
        .or(`sender.eq.${nameKey},receiver.eq.${nameKey}`)
        .limit(1)

      if (messageCheckError) {
        setConnection((c) => ({ ...c, status: 'idle', message: '', lastChangeAt: Date.now() }))
        setAuthError('Unable to verify identity right now. Try again.')
        return false
      }

      if (!identityExists && (existingMessages?.length ?? 0) > 0 && !isSameDeviceIdentity) {
        setConnection((c) => ({ ...c, status: 'idle', message: '', lastChangeAt: Date.now() }))
        setAuthError('That display name is reserved. Choose another.')
        return false
      }

      if (identityExists && !effectiveSecret) {
        setConnection((c) => ({ ...c, status: 'idle', message: '', lastChangeAt: Date.now() }))
        setAuthError('Secret key required for this display name.')
        return false
      }

      if (!identityExists && !effectiveSecret) {
        setConnection((c) => ({ ...c, status: 'idle', message: '', lastChangeAt: Date.now() }))
        setAuthError('Set a secret key to claim this display name.')
        return false
      }

      if (!identityExists && effectiveSecret.length < 8) {
        setConnection((c) => ({ ...c, status: 'idle', message: '', lastChangeAt: Date.now() }))
        setAuthError('Secret key must be at least 8 characters.')
        return false
      }

      if (identityExists) {
        const { data: verified, error: verifyError } = await supabase.rpc(IDENTITY_VERIFY_RPC, {
          p_name_key: nameKey,
          p_secret_key: effectiveSecret,
        })
        if (verifyError || !verified) {
          setConnection((c) => ({ ...c, status: 'idle', message: '', lastChangeAt: Date.now() }))
          setAuthError('Secret key is incorrect.')
          return false
        }
      } else {
        const { data: created, error: createError } = await supabase.rpc(IDENTITY_CREATE_RPC, {
          p_name_key: nameKey,
          p_display_name: cleanDisplayName,
          p_avatar_url: cleanAvatar,
          p_secret_key: effectiveSecret,
        })
        if (createError || !created) {
          console.log(createError)
          setConnection((c) => ({ ...c, status: 'idle', message: '', lastChangeAt: Date.now() }))
          setAuthError('That display name is already claimed.')
          return false
        }
      }

      sessionSecretRef.current = { nameKey, secretKey: effectiveSecret }

      if (lobbyChannelRef.current) {
        try {
          await lobbyChannelRef.current.unsubscribe()
        } catch {
          // ignore
        }
        lobbyChannelRef.current = null
      }

      const channel = supabase.channel(LOBBY_CHANNEL, { config: { presence: { key: nameKey } } })
      lobbyChannelRef.current = channel

      const syncPromise = new Promise((resolve) => {
        channel.on('presence', { event: 'sync' }, () => {
          updateOnlineFromPresence()
          resolve(true)
        })
        channel.on('presence', { event: 'join' }, updateOnlineFromPresence)
        channel.on('presence', { event: 'leave' }, updateOnlineFromPresence)
      })

      return await new Promise((resolve) => {
        channel.subscribe(async (status) => {
          if (connectAbortRef.current.aborted) return

          if (status === 'SUBSCRIBED') {
            setConnection((c) => ({
              ...c,
              status: 'connected',
              message: 'Connected',
              lastChangeAt: Date.now(),
            }))

            await channel.track({
              displayName: cleanDisplayName,
              avatarUrl: cleanAvatar,
              clientId,
              joinedAt: myJoinedAtRef.current,
            })

            await syncPromise

            const waitStart = Date.now()
            let metas = []
            while (Date.now() - waitStart < 2000) {
              const state = channel.presenceState()
              metas = state[nameKey] ?? []
              if (metas.some((m) => m.clientId === clientId)) break
              await new Promise((r) => window.setTimeout(r, 80))
            }

            if (!metas || metas.length === 0) {
              setConnection((c) => ({ ...c, status: 'idle', message: '', lastChangeAt: Date.now() }))
              setAuthError('Presence did not sync. Retry.')
              try {
                await channel.untrack()
              } catch {
                // ignore
              }
              try {
                await channel.unsubscribe()
              } catch {
                // ignore
              }
              lobbyChannelRef.current = null
              resolve(false)
              return
            }

            const sorted = [...metas].sort((a, b) => {
              const aj = a.joinedAt ?? 0
              const bj = b.joinedAt ?? 0
              if (aj !== bj) return aj - bj
              const ac = a.clientId ?? ''
              const bc = b.clientId ?? ''
              return ac.localeCompare(bc)
            })
            const winner = sorted[0]
            if (winner?.clientId !== clientId) {
              setAuthError('That display name is already in use.')
              setConnection((c) => ({ ...c, status: 'idle', message: '', lastChangeAt: Date.now() }))
              try {
                await channel.untrack()
              } catch {
                // ignore
              }
              try {
                await channel.unsubscribe()
              } catch {
                // ignore
              }
              lobbyChannelRef.current = null
              resolve(false)
              return
            }

            setMe(stored)
            localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(stored))
            try {
              await supabase.rpc(IDENTITY_TOUCH_RPC, { p_name_key: nameKey })
            } catch {
              // ignore
            }
            refreshConversations()
            resolve(true)
            return
          }

          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            setConnection((c) => {
              const recentDisconnects = c.recentDisconnects + 1
              return {
                ...c,
                status: navigator.onLine ? 'reconnecting' : 'offline',
                message: navigator.onLine ? 'Reconnecting…' : 'Offline',
                recentDisconnects,
                quality: computeConnectionQuality(recentDisconnects),
                lastChangeAt: Date.now(),
              }
            })
          }

          if (status === 'CLOSED') {
            setConnection((c) => {
              const recentDisconnects = c.recentDisconnects + 1
              return {
                ...c,
                status: navigator.onLine ? 'reconnecting' : 'offline',
                message: navigator.onLine ? 'Reconnecting…' : 'Offline',
                recentDisconnects,
                quality: computeConnectionQuality(recentDisconnects),
                lastChangeAt: Date.now(),
              }
            })
          }
        })
      })
    },
    [canUseSupabase, refreshConversations, updateOnlineFromPresence],
  )

  useEffect(() => {
    const stored = safeParseJson(localStorage.getItem(STORAGE_PROFILE_KEY))
    if (!stored?.displayName) return
    if (!navigator.onLine) return
    setMe(null)
  }, [])

  useEffect(() => {
    function onOnline() {
      setConnection((c) => ({
        ...c,
        status: c.status === 'offline' ? 'reconnecting' : c.status,
        message: c.status === 'offline' ? 'Reconnecting…' : c.message,
        lastChangeAt: Date.now(),
      }))
    }

    function onOffline() {
      setConnection((c) => ({
        ...c,
        status: 'offline',
        message: 'Offline',
        lastChangeAt: Date.now(),
      }))
    }

    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  useEffect(() => {
    if (!me) return
    if (connection.status === 'connected') {
      reconnectAttemptRef.current = 0
      reconnectInFlightRef.current = false
      return
    }
    if (!navigator.onLine) return
    if (!canUseSupabase) return

    const attempt = reconnectAttemptRef.current
    const delay = Math.min(30000, 900 + attempt * attempt * 900)
    const t = window.setTimeout(async () => {
      if (reconnectInFlightRef.current) return
      reconnectInFlightRef.current = true
      try {
        await connect({
          displayName: me.displayName,
          avatarUrl: me.avatarUrl ?? '',
          secretKey: sessionSecretRef.current.nameKey === me.nameKey ? sessionSecretRef.current.secretKey : '',
        })
      } finally {
        reconnectInFlightRef.current = false
        reconnectAttemptRef.current += 1
      }
    }, delay)
    return () => window.clearTimeout(t)
  }, [canUseSupabase, connect, connection.status, me])

  useEffect(() => {
    if (!me) return
    if (connection.status === 'connected') return
    const start = Date.now()
    const t = window.setInterval(() => {
      const elapsed = Date.now() - start
      if (elapsed < 10 * 60 * 1000) return
      if (connection.recentDisconnects < 6) return
      setForcedLogout('Logging you out — your connection is lacking.')
      disconnect('Connection too unstable')
      window.clearInterval(t)
    }, 5000)
    return () => window.clearInterval(t)
  }, [connection.recentDisconnects, connection.status, disconnect, me])

  const value = {
    me,
    partner,
    setPartner,
    onlineUsers,
    conversations,
    refreshConversations,
    connection,
    authError,
    forcedLogout,
    connect,
    disconnect,
    supabase: canUseSupabase ? supabase : null,
    storedProfile: safeParseJson(localStorage.getItem(STORAGE_PROFILE_KEY)),
  }

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}
