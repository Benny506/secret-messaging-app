import { motion as Motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import Avatar from '../components/Avatar.jsx'
import { useAppState } from '../state/appStateContext.js'
import { decryptMessage, encryptMessage, generateQKDKey } from '../lib/encrypt.js'

function makeConversationId(aKey, bKey) {
  const a = (aKey ?? '').toString()
  const b = (bKey ?? '').toString()
  return [a, b].sort().join('|')
}

function makeLocalId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return `local_${crypto.randomUUID()}`
  return `local_${Math.random().toString(16).slice(2)}${Date.now().toString(16)}`
}

function delay(ms) {
  return new Promise((r) => window.setTimeout(r, ms))
}

export default function ChatPage() {
  const navigate = useNavigate()
  const { peerKey } = useParams()
  const listRef = useRef(null)
  const channelRef = useRef(null)
  const decryptTimersRef = useRef(new Map())
  const [draft, setDraft] = useState('')
  const [rows, setRows] = useState([])
  const [localPending, setLocalPending] = useState([])
  const [decryptedById, setDecryptedById] = useState({})
  const [decryptingById, setDecryptingById] = useState({})
  const [loading, setLoading] = useState(true)
  const [sendError, setSendError] = useState('')
  const [sending, setSending] = useState(false)
  const [peerTyping, setPeerTyping] = useState(false)
  const lastTypingSentRef = useRef(0)

  const { me, onlineUsers, conversations, setPartner, refreshConversations, connection, supabase } = useAppState()

  const peerFromOnline = useMemo(
    () => onlineUsers.find((u) => u.nameKey === peerKey) ?? null,
    [onlineUsers, peerKey],
  )
  const peerFromHistory = useMemo(
    () => conversations.find((c) => c.peerKey === peerKey) ?? null,
    [conversations, peerKey],
  )
  const peer = useMemo(() => {
    if (peerFromOnline)
      return { nameKey: peerFromOnline.nameKey, displayName: peerFromOnline.displayName, avatarUrl: peerFromOnline.avatarUrl }
    if (peerFromHistory)
      return { nameKey: peerFromHistory.peerKey, displayName: peerFromHistory.peerName, avatarUrl: peerFromHistory.peerAvatarUrl }
    if (!peerKey) return null
    return { nameKey: peerKey, displayName: peerKey, avatarUrl: '' }
  }, [peerFromHistory, peerFromOnline, peerKey])

  useEffect(() => {
    if (!me) return
    if (!peer) return
    setPartner(peer)
  }, [me, peer, setPartner])

  useEffect(() => {
    if (!me) return
    if (!peer) return
    if (!supabase) return
    if (connection.status !== 'connected') return

    let cancelled = false
    let channel = null

    function scheduleDecrypt(row) {
      const id = row?.id
      if (!id) return
      if (decryptTimersRef.current.has(id)) return
      setDecryptingById((prev) => ({ ...prev, [id]: true }))
      const timer = window.setTimeout(() => {
        decryptTimersRef.current.delete(id)
        setDecryptedById((prev) => {
          try {
            return { ...prev, [id]: decryptMessage(row.encrypted_message, row.qkd_key) }
          } catch {
            return { ...prev, [id]: '[decrypt failed]' }
          }
        })
        setDecryptingById((prev) => {
          const n = { ...prev }
          delete n[id]
          return n
        })
      }, 220)
      decryptTimersRef.current.set(id, timer)
    }

    async function run() {
      setLoading(true)
      setSendError('')
      setDecryptedById({})
      setDecryptingById({})
      setLocalPending([])
      const { data, error } = await supabase
        .from('secret_messaging_app_messages')
        .select('id,sender,receiver,encrypted_message,qkd_key,created_at')
        .or(`and(sender.eq.${me.nameKey},receiver.eq.${peer.nameKey}),and(sender.eq.${peer.nameKey},receiver.eq.${me.nameKey})`)
        .order('created_at', { ascending: true })
        .limit(250)

      if (!cancelled) {
        if (error) setSendError(error.message || 'Failed to load messages.')
        setRows(data ?? [])
        setLoading(false)
      }

      channel = supabase.channel(`noirsignal:dm:${me.nameKey}:${peer.nameKey}`)
      channel.on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'secret_messaging_app_messages', filter: `sender=eq.${me.nameKey}` },
        (payload) => {
          const next = payload.new
          if (next?.receiver !== peer.nameKey) return
          setRows((prev) => {
            if (prev.some((m) => m.id === next.id)) return prev
            return [...prev, next]
          })
          setDecryptedById((prev) => {
            if (prev[next.id]) return prev
            try {
              return { ...prev, [next.id]: decryptMessage(next.encrypted_message, next.qkd_key) }
            } catch {
              return { ...prev, [next.id]: '[decrypt failed]' }
            }
          })
        },
      )
      channel.on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'secret_messaging_app_messages', filter: `sender=eq.${peer.nameKey}` },
        (payload) => {
          const next = payload.new
          if (next?.receiver !== me.nameKey) return
          setRows((prev) => {
            if (prev.some((m) => m.id === next.id)) return prev
            return [...prev, next]
          })
          scheduleDecrypt(next)
        },
      )
      channel.on('broadcast', { event: 'typing' }, () => {
        setPeerTyping(true)
        setTimeout(() => setPeerTyping(false), 1200)
      })
      channel.subscribe()
      channelRef.current = channel
    }

    run()

    return () => {
      cancelled = true
      if (channel) supabase.removeChannel(channel)
      channelRef.current = null
    }
  }, [connection.status, me, peer, supabase])

  useEffect(() => {
    if (loading) return
    if (!me) return
    if (!rows.length) return

    const meKey = me.nameKey

    // Decrypt messages sent by ME immediately
    setDecryptedById((prev) => {
      let changed = false
      const next = { ...prev }

      for (const r of rows) {
        if (!r?.id) continue
        if (r.sender !== meKey) continue
        if (next[r.id]) continue

        try {
          next[r.id] = decryptMessage(r.encrypted_message, r.qkd_key)
        } catch {
          next[r.id] = '[decrypt failed]'
        }

        changed = true
      }

      return changed ? next : prev
    })

    // Decrypt messages from peer with delay (visual effect)
    for (const r of rows) {
      if (!r?.id) continue
      if (r.sender === meKey) continue
      if (decryptedById[r.id]) continue
      if (decryptTimersRef.current.has(r.id)) continue

      setDecryptingById((prev) => ({ ...prev, [r.id]: true }))

      const timer = window.setTimeout(() => {
        decryptTimersRef.current.delete(r.id)

        setDecryptedById((prev) => {
          try {
            return {
              ...prev,
              [r.id]: decryptMessage(r.encrypted_message, r.qkd_key),
            }
          } catch {
            return {
              ...prev,
              [r.id]: '[decrypt failed]',
            }
          }
        })

        setDecryptingById((prev) => {
          const next = { ...prev }
          delete next[r.id]
          return next
        })
      }, 240)

      decryptTimersRef.current.set(r.id, timer)
    }
  }, [loading, me, rows]) // ❗ FIXED: removed decryptedById

  useEffect(() => {
    return () => {
      for (const timer of decryptTimersRef.current.values()) window.clearTimeout(timer)
      decryptTimersRef.current.clear()
    }
  }, [])

  useEffect(() => {
    if (!listRef.current) return
    listRef.current.scrollTop = listRef.current.scrollHeight
  }, [rows, loading])

  if (!me) return <Navigate to="/" replace />
  if (!peer) return <Navigate to="/lobby" replace />

  if (!supabase) {
    return (
      <section className="card stageCard chatCard">
        <div className="emptyState">
          <div className="emptyTitle">Supabase not configured</div>
          <div className="subtle">Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable chat.</div>
        </div>
      </section>
    )
  }

  if (connection.status !== 'connected') {
    return (
      <section className="card stageCard chatCard">
        <div className="emptyState">
          <div className="emptyTitle">Connection required</div>
          <div className="subtle">
            {connection.status === 'offline'
              ? 'You are offline. Reconnect to continue.'
              : 'Network is unstable. Trying to reconnect…'}
          </div>
          <div style={{ height: 14 }} />
          <button className="btn ghost" onClick={() => navigate('/lobby')}>
            Back to lobby
          </button>
        </div>
      </section>
    )
  }

  const conversationId = makeConversationId(me.nameKey, peer.nameKey)

  const displayRows = useMemo(() => {
    const combined = [...rows, ...localPending]
    return combined.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
  }, [localPending, rows])

  function sendTyping() {
    const now = Date.now()
    if (now - lastTypingSentRef.current < 600) return
    lastTypingSentRef.current = now
    channelRef.current?.send({
      type: 'broadcast',
      event: 'typing',
      payload: { at: now },
    })
  }

  async function sendWithPhases(text) {
    if (!supabase) return
    if (!me) return
    if (!peer) return
    if (connection.status !== 'connected') return

    const localId = makeLocalId()
    const createdAt = new Date().toISOString()

    setSendError('')
    setSending(true)
    setLocalPending((prev) => [
      ...prev,
      {
        id: localId,
        sender: me.nameKey,
        receiver: peer.nameKey,
        created_at: createdAt,
        phase: 'encrypting',
        text,
      },
    ])

    await delay(260)
    setLocalPending((prev) => prev.map((m) => (m.id === localId ? { ...m, phase: 'sending' } : m)))

    const qkdKey = generateQKDKey(64)
    const encrypted = encryptMessage(text, qkdKey)
    const { data, error } = await supabase
      .from('secret_messaging_app_messages')
      .insert({
        sender: me.nameKey,
        receiver: peer.nameKey,
        encrypted_message: encrypted,
        qkd_key: qkdKey,
      })
      .select('id,sender,receiver,encrypted_message,qkd_key,created_at')
      .single()

    if (error) {
      setSendError(error.message || 'Failed to send.')
      setLocalPending((prev) => prev.filter((m) => m.id !== localId))
      setSending(false)
      return
    }

    setLocalPending((prev) => prev.filter((m) => m.id !== localId))
    if (data?.id) {
      setRows((prev) => {
        if (prev.some((m) => m.id === data.id)) return prev
        return [...prev, data]
      })
      setDecryptedById((prev) => ({ ...prev, [data.id]: text }))
    }
    setSending(false)
  }

  return (
    <section className="card stageCard chatCard">
      <div className="chatHeader">
        <button
          className="btn ghost"
          onClick={() => {
            navigate('/lobby')
          }}
        >
          Lobby
        </button>

        <div className="chatHeaderCenter">
          <div className="chatPeer">
            <Avatar name={peer.displayName} url={peer.avatarUrl ?? ''} size={34} />
            <div className="chatPeerText">
              <div className="chatPeerName">{peer.displayName}</div>
              <div className="chatPeerMeta">{conversationId}</div>
            </div>
          </div>
        </div>

        <div className="chatHeaderRight">
          <span className="pill danger">live</span>
        </div>
      </div>

      <div className="messages" ref={listRef}>
        {loading ? (
          <div className="emptyState">
            <div className="emptyTitle">Loading…</div>
            <div className="subtle">Syncing messages from storage.</div>
          </div>
        ) : null}

        {!loading && rows.length === 0 ? (
          <div className="emptyState">
            <div className="emptyTitle">No messages yet</div>
            <div className="subtle">Send the first one.</div>
          </div>
        ) : null}

        {displayRows.map((m) => (
          <Motion.div
            key={m.id}
            className={`bubbleRow ${m.sender === me.nameKey ? 'me' : 'them'}`}
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <div
              className={`bubble ${m.phase === 'encrypting' ? 'encrypting' : m.phase === 'sending' ? 'sending' : decryptingById[m.id] ? 'decrypting' : ''
                }`}
            >
              <div className="bubbleText">
                {m.phase === 'encrypting' ? (
                  <span className="phaseInline">
                    Encrypting<span className="phaseDot" /> <span className="phaseDot" /> <span className="phaseDot" />
                  </span>
                ) : m.phase === 'sending' ? (
                  <span className="phaseInline">
                    Sending<span className="phaseDot" /> <span className="phaseDot" /> <span className="phaseDot" />
                  </span>
                ) : decryptingById[m.id] ? (
                  <span className="decryptingInline">
                    Decrypting<span className="decryptDot" /> <span className="decryptDot" /> <span className="decryptDot" />
                  </span>
                ) : (
                  decryptedById[m.id] ?? ''
                )}
              </div>
            </div>
          </Motion.div>
        ))}

        {peerTyping ? (
          <Motion.div className="bubbleRow them" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div className="bubble typing">
              <span className="typingDot" />
              <span className="typingDot" />
              <span className="typingDot" />
            </div>
          </Motion.div>
        ) : null}
      </div>

      <div className="composer">
        <input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value)
            sendTyping()
          }}
          placeholder="Write something…"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              const text = draft.trim()
              if (!text || sending) return
              setDraft('')
              sendWithPhases(text)
            }
          }}
        />
        <Motion.button
          className="btn primary send"
          type="button"
          onClick={() => {
            const text = draft.trim()
            if (!text || sending) return
            setDraft('')
            sendWithPhases(text)
          }}
          whileTap={{ scale: 0.98 }}
          whileHover={{ y: -1 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          {sending ? 'Sending…' : 'Send'}
        </Motion.button>
      </div>

      {sendError ? <div className="fieldHelp bad">{sendError}</div> : null}
    </section>
  )
}
