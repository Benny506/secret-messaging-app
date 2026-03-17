import { motion as Motion } from 'motion/react'
import { useEffect, useMemo } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import Avatar from '../components/Avatar.jsx'
import { useAppState } from '../state/appStateContext.js'

export default function PairingPage() {
  const navigate = useNavigate()
  const { peerKey } = useParams()
  const { me, onlineUsers, conversations, setPartner, connection } = useAppState()

  const peerFromOnline = useMemo(
    () => onlineUsers.find((u) => u.nameKey === peerKey) ?? null,
    [onlineUsers, peerKey],
  )
  const peerFromHistory = useMemo(
    () => conversations.find((c) => c.peerKey === peerKey) ?? null,
    [conversations, peerKey],
  )
  const peer = useMemo(() => {
    if (peerFromOnline) return { nameKey: peerFromOnline.nameKey, displayName: peerFromOnline.displayName, avatarUrl: peerFromOnline.avatarUrl }
    if (peerFromHistory) return { nameKey: peerFromHistory.peerKey, displayName: peerFromHistory.peerName, avatarUrl: peerFromHistory.peerAvatarUrl }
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
    if (connection.status !== 'connected') return
    const t = window.setTimeout(() => {
      navigate(`/chat/${peer.nameKey}`, { replace: true })
    }, 1450)
    return () => window.clearTimeout(t)
  }, [connection.status, me, navigate, peer])

  if (!me) return <Navigate to="/" replace />
  if (!peer) return <Navigate to="/lobby" replace />

  return (
    <section className="card stageCard pairingCard">
      <div className="pairingTop">
        <div className="kicker">Pairing</div>
        <button className="btn ghost" onClick={() => navigate('/lobby')}>
          Back
        </button>
      </div>

      <div className="pairStage">
        <Motion.div
          className="pairCard"
          initial={{ x: -60, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          <Avatar name={me.displayName} url={me.avatarUrl} size={76} accent />
          <div className="pairName">{me.displayName}</div>
          <div className="pairMeta">initiator</div>
        </Motion.div>

        <div className="pairLink" aria-hidden="true">
          <Motion.div
            className="linkPulse"
            animate={{ scaleX: [0.75, 1, 0.78], opacity: [0.35, 0.9, 0.35] }}
            transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
          />
          <div className="linkCore" />
        </div>

        <Motion.div
          className="pairCard"
          initial={{ x: 60, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.45, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
        >
          <Avatar name={peer.displayName} url={peer.avatarUrl} size={76} />
          <div className="pairName">{peer.displayName}</div>
          <div className="pairMeta">recipient</div>
        </Motion.div>
      </div>

      <div className="pairingStatus">
        <div className="pairingLine">
          <span className="pill danger">AES-ish</span>
          <span className="pill ok">handshake</span>
          <span className="pill warn">zero-trust</span>
        </div>
        <div className="subtle">{connection.status === 'connected' ? 'Establishing secure channel…' : 'Waiting for a stable connection…'}</div>
        <div className="progress">
          <Motion.div
            className="bar"
            initial={{ x: '-70%' }}
            animate={{ x: '120%' }}
            transition={{ duration: 1.05, repeat: Infinity, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
      </div>
    </section>
  )
}
