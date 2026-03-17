import { motion as Motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import Avatar from '../components/Avatar.jsx'
import { isValidHostedUrl } from '../lib/url.js'
import { useAppState } from '../state/appStateContext.js'

function normalizeNameKey(displayName) {
  return (displayName ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
}

export default function SetupPage() {
  const navigate = useNavigate()
  const { me, connect, authError, forcedLogout, connection, supabase, storedProfile } = useAppState()
  const [attempting, setAttempting] = useState(false)

  const [nameInput, setNameInput] = useState('')
  const [avatarInput, setAvatarInput] = useState('')
  const [secretInput, setSecretInput] = useState('')
  const [identityState, setIdentityState] = useState('unknown')
  const [checkingIdentity, setCheckingIdentity] = useState(false)

  const trimmedName = nameInput.trim()
  const trimmedAvatar = avatarInput.trim()

  const nameOk = trimmedName.length >= 2
  const avatarOk = trimmedAvatar.length === 0 || isValidHostedUrl(trimmedAvatar)
  const canEnter = nameOk && avatarOk

  const previewUrl = useMemo(() => {
    if (!trimmedAvatar.length) return ''
    if (!avatarOk) return ''
    return trimmedAvatar
  }, [avatarOk, trimmedAvatar])

  useEffect(() => {
    if (!supabase) {
      setIdentityState('unknown')
      return
    }
    if (!nameOk) {
      setIdentityState('unknown')
      return
    }
    const nameKey = normalizeNameKey(trimmedName)
    let cancelled = false
    setCheckingIdentity(true)
    const t = window.setTimeout(async () => {
      const { data, error } = await supabase.rpc('secret_messaging_app_identity_exists', { p_name_key: nameKey })
      if (cancelled) return
      setCheckingIdentity(false)
      if (error) {
        setIdentityState('unknown')
        return
      }
      setIdentityState(data ? 'exists' : 'new')
    }, 280)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [nameOk, supabase, trimmedName])

  useEffect(() => {
    if (storedProfile?.nameKey && normalizeNameKey(trimmedName) === storedProfile.nameKey) {
      setAvatarInput(storedProfile.avatarUrl ?? '')
    }
  }, [storedProfile?.avatarUrl, storedProfile?.nameKey, trimmedName])

  if (me) return <Navigate to="/lobby" replace />

  return (
    <section className="card stageCard">
      <div className="setupGrid">
        <div className="setupLeft">
          <div className="kicker">Secure Lobby</div>
          <h1 className="h1">Enter with style.</h1>
          <p className="subtle">
            Choose a name, optionally add an avatar URL, then match with someone inside the lobby.
          </p>

          <div className="fieldStack">
            {forcedLogout ? <div className="fieldHelp bad">{forcedLogout}</div> : null}
            {authError ? <div className="fieldHelp bad">{authError}</div> : null}
            {connection.status === 'error' ? <div className="fieldHelp bad">{connection.message}</div> : null}
            <label className="field">
              <div className="labelRow">
                <span>Display name</span>
                <span className={`pill ${nameOk ? 'ok' : 'warn'}`}>{nameOk ? 'ready' : 'min 2'}</span>
              </div>
              <input
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Vanta"
                autoComplete="nickname"
                inputMode="text"
                spellCheck={false}
              />
            </label>

            <label className="field">
              <div className="labelRow">
                <span>Secret key</span>
                <span className={`pill ${identityState === 'exists' ? 'warn' : identityState === 'new' ? 'ok' : ''}`}>
                  {checkingIdentity ? 'checking' : identityState === 'exists' ? 'required' : identityState === 'new' ? 'set now' : '—'}
                </span>
              </div>
              <input
                value={secretInput}
                onChange={(e) => setSecretInput(e.target.value)}
                placeholder={identityState === 'exists' ? 'Enter your secret key' : 'Create a secret key (min 8 chars)'}
                autoComplete="off"
                inputMode="text"
                spellCheck={false}
              />
              <div className="fieldHelp">This key cannot be reset. Store it somewhere safe.</div>
            </label>

            <label className="field">
              <div className="labelRow">
                <span>Avatar URL</span>
                <span className={`pill ${avatarOk ? 'ok' : 'bad'}`}>
                  {trimmedAvatar.length === 0 ? 'optional' : avatarOk ? 'valid' : 'invalid'}
                </span>
              </div>
              <input
                value={avatarInput}
                onChange={(e) => setAvatarInput(e.target.value)}
                placeholder="https://…"
                autoComplete="url"
                inputMode="url"
                spellCheck={false}
              />
              {!avatarOk ? <div className="fieldHelp bad">Use a valid http(s) URL (hosted image).</div> : null}
            </label>

            <div className="actions">
              <button
                className="btn primary"
                disabled={!canEnter || attempting}
                onClick={async () => {
                  if (!canEnter) return
                  setAttempting(true)
                  try {
                    const ok = await connect({
                      displayName: trimmedName,
                      avatarUrl: trimmedAvatar.length ? trimmedAvatar : '',
                      secretKey: secretInput,
                    })
                    if (ok) navigate('/lobby')
                  } finally {
                    setAttempting(false)
                  }
                }}
              >
                {attempting ? 'Connecting…' : 'Enter lobby'}
              </button>
              <button
                className="btn ghost"
                onClick={() => {
                  setNameInput('Nyx')
                  setAvatarInput(
                    'https://images.unsplash.com/photo-1520974735194-6a3e721fa216?w=300&auto=format&fit=crop&q=60',
                  )
                }}
              >
                Use a vibe
              </button>
            </div>
          </div>
        </div>

        <div className="setupRight">
          <div className="previewCard">
            <div className="previewHeader">
              <div className="previewTitle">Preview</div>
              <div className="previewMeta">gloss • blur • redline</div>
            </div>
            <div className="previewBody">
              <div className="previewAvatarWrap">
                <Avatar name={trimmedName || 'You'} url={previewUrl} size={92} accent />
                <Motion.div
                  className="ringPulse"
                  animate={{ opacity: [0.35, 0.75, 0.35], scale: [0.92, 1.02, 0.92] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                  aria-hidden="true"
                />
              </div>
              <div className="previewName">{trimmedName || 'Your Name'}</div>
              <div className="previewBadgeRow">
                <div className="chip">end-to-end vibe</div>
                <div className="chip danger">redacted</div>
              </div>
              <div className="previewMock">
                <div className="mockLine" />
                <div className="mockLine short" />
                <div className="mockLine" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
