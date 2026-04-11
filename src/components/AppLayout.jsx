import { AnimatePresence, motion as Motion } from 'motion/react'
import { Outlet, useLocation, Link, useNavigate } from 'react-router-dom'
import Avatar from './Avatar.jsx'
import Logo from './Branding/Logo.jsx'
import { useAppState } from '../state/appStateContext.js'

function getActiveTitle(pathname) {
  if (pathname === '/') return 'Protocol Discovery'
  if (pathname === '/setup') return 'Secure Entry'
  if (pathname.startsWith('/lobby')) return 'Active Users'
  if (pathname.startsWith('/pairing')) return 'Pairing Link'
  if (pathname.startsWith('/chat')) return 'Live Signal'
  return 'Noir'
}

export default function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { me } = useAppState()
  const activeTitle = getActiveTitle(location.pathname)

  const isLanding = location.pathname === '/'

  return (
    <div className="appShell">
      <div className="bg" aria-hidden="true">
        <div className="orb o1" />
        <div className="orb o2" />
        <div className="orb o3" />
        <div className="grid" />
        <div className="noise" />
      </div>

      <header className="topBar">
        <div className="brand">
          <Link to="/" style={{ textDecoration: 'none', color: 'inherit' }}>
            <Logo size={32} />
          </Link>
          <div className="brandText">
            <div className="brandTitle">NoirSignal</div>
            <div className="brandSub">{activeTitle}</div>
          </div>
        </div>
        <div className="topRight">
          {me ? (
            <div className="mePill">
              <Avatar name={me.displayName} url={me.avatarUrl} size={30} />
              <div className="mePillText">
                <div className="meName">{me.displayName}</div>
                <div className="meMeta">online</div>
              </div>
            </div>
          ) : (
            <div className="d-flex align-items-center gap-3">
              <div className="hintPill d-none d-md-block">Dark. Fast. Private.</div>
              {isLanding && (
                <Link to="/setup" className="btn ghost py-2 px-3" style={{ fontSize: '13px' }}>
                  Initiate Protocol
                </Link>
              )}
            </div>
          )}
        </div>
      </header>

      <main className={isLanding ? 'discoveryRoot' : 'stage'}>
        <AnimatePresence mode="wait">
          <Motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 14, filter: 'blur(7px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -10, filter: 'blur(10px)' }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            style={{ width: '100%', height: '100%' }}
          >
            <Outlet />
          </Motion.div>
        </AnimatePresence>
      </main>

      <footer className="footer">
        <div className="footerLeft">Simulated pairing & chat flow • No backend</div>
        <div className="footerRight">
          <span className="pill">dark</span>
          <span className="pill danger">red</span>
          <span className="pill ok">motion</span>
        </div>
      </footer>
    </div>
  )
}
