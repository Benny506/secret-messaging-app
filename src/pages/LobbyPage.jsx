import { motion as Motion } from 'motion/react'
import { useEffect, useMemo } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import Avatar from '../components/Avatar.jsx'
import { useAppState } from '../state/appStateContext.js'

export default function LobbyPage() {
  const navigate = useNavigate()
  const { me, setPartner, onlineUsers, conversations, refreshConversations, disconnect, connection } = useAppState()

  useEffect(() => {
    if (!me) return
    refreshConversations()
  }, [me, refreshConversations])

  const meKey = me?.nameKey ?? ''
  const othersOnline = useMemo(
    () => onlineUsers.filter((u) => u.nameKey !== meKey),
    [meKey, onlineUsers],
  )

  if (!me) return <Navigate to="/" replace />

  return (
    <section className="card stageCard">
      <div className="lobbyTop">
        <div>
          <div className="kicker">Lobby</div>
          <h1 className="h1 tight">Pick someone to pair with.</h1>
          <p className="subtle">
            {connection.status === 'connected'
              ? 'Online users come from a realtime channel.'
              : connection.status === 'offline'
                ? 'You are offline. Reconnect to see who’s online.'
                : 'Connection is unstable. Reconnecting…'}
          </p>
        </div>
        <button
          className="btn ghost"
          onClick={() => {
            disconnect('Signed out')
            navigate('/', { replace: true })
          }}
        >
          Sign out
        </button>
      </div>

      <div className="twoCol">
        <div className="col">
          <div className="sectionTitle">
            <div>Online</div>
            <div className={`pill ${connection.quality === 'poor' ? 'bad' : connection.quality === 'unstable' ? 'warn' : 'ok'}`}>
              {connection.status === 'connected' ? connection.quality : connection.status}
            </div>
          </div>

          {connection.status !== 'connected' ? (
            <div className="emptyState">
              <div className="emptyTitle">Connection required</div>
              <div className="subtle">Hold tight. Trying to reconnect…</div>
            </div>
          ) : othersOnline.length === 0 ? (
            <div className="emptyState">
              <div className="emptyTitle">No one is online</div>
              <div className="subtle">Leave this tab open and they’ll appear instantly.</div>
            </div>
          ) : (
            <div className="userList" role="list">
              {othersOnline.map((u) => (
                <Motion.button
                  key={u.nameKey}
                  className="userRow"
                  type="button"
                  onClick={() => {
                    setPartner({ nameKey: u.nameKey, displayName: u.displayName, avatarUrl: u.avatarUrl })
                    navigate(`/pairing/${u.nameKey}`)
                  }}
                  whileHover={{ y: -2, scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  role="listitem"
                >
                  <div className="userRowLeft">
                    <Avatar name={u.displayName} url={u.avatarUrl} size={46} />
                    <div className="userRowText">
                      <div className="userRowName">{u.displayName}</div>
                      <div className="userRowStatus online">
                        <span className="dot" aria-hidden="true" />
                        online
                      </div>
                    </div>
                  </div>
                  <div className="userRowRight">
                    <span className="pill danger">pair</span>
                  </div>
                  <div className="sheen" aria-hidden="true" />
                </Motion.button>
              ))}
            </div>
          )}
        </div>

        <div className="col">
          <div className="sectionTitle">
            <div>Conversations</div>
            <div className="pill">persisted</div>
          </div>

          {conversations.length === 0 ? (
            <div className="emptyState">
              <div className="emptyTitle">No conversations yet</div>
              <div className="subtle">Start one from the online list.</div>
            </div>
          ) : (
            <div className="userList" role="list">
              {conversations.map((c) => (
                <Motion.button
                  key={c.conversationId}
                  className="userRow"
                  type="button"
                  onClick={() => {
                    setPartner({ nameKey: c.peerKey, displayName: c.peerName, avatarUrl: c.peerAvatarUrl })
                    navigate(`/chat/${c.peerKey}`)
                  }}
                  whileHover={{ y: -2, scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  role="listitem"
                >
                  <div className="userRowLeft">
                    <Avatar name={c.peerName} url={c.peerAvatarUrl} size={46} />
                    <div className="userRowText">
                      <div className="userRowName">{c.peerName}</div>
                      <div className="userRowStatus">
                        <span className="dot" aria-hidden="true" style={{ background: 'rgba(255,255,255,0.35)', boxShadow: 'none' }} />
                        {c.lastMessage ? c.lastMessage.slice(0, 40) : '—'}
                      </div>
                    </div>
                  </div>
                  <div className="userRowRight">
                    <span className="pill">open</span>
                  </div>
                  <div className="sheen" aria-hidden="true" />
                </Motion.button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
