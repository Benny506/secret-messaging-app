import { AnimatePresence, motion as Motion } from 'motion/react'
import { Outlet, useLocation } from 'react-router-dom'
import Avatar from './Avatar.jsx'
import { useAppState } from '../state/appStateContext.js'

function getActiveTitle(pathname) {
  if (pathname === '/') return 'Enter Lobby'
  if (pathname.startsWith('/lobby')) return 'Choose a User'
  if (pathname.startsWith('/pairing')) return 'Pairing'
  if (pathname.startsWith('/chat')) return 'Chat'
  return 'Noir'
}

export default function AppLayout() {
  const location = useLocation()
  const { me } = useAppState()
  const activeTitle = getActiveTitle(location.pathname)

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
          <div className="brandMark" aria-hidden="true" />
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
            <div className="hintPill">Dark. Fast. Private.</div>
          )}
        </div>
      </header>

      <main className="stage">
        <AnimatePresence mode="wait">
          <Motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 14, filter: 'blur(7px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -10, filter: 'blur(10px)' }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            style={{ width: '100%' }}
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
