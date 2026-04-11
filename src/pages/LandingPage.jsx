import { motion as Motion, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'
import { Navigate } from 'react-router-dom'
import { useAppState } from '../state/appStateContext.js'
import Logo from '../components/Branding/Logo.jsx'

/**
 * NoirSignal Elite Discovery Experience
 * A 100vw immersive narrative deconstructing the Redline protocol.
 * Featuring high-fidelity SVG schematics and monolith typography.
 */
export default function LandingPage() {
  const { me } = useAppState()
  const containerRef = useRef(null)

  if (me) return <Navigate to="/lobby" replace />

  return (
    <div className="discoveryRoot" ref={containerRef}>
      {/* 01: THE MONOLITH HERO */}
      <section className="monolithHero">
        <Motion.div 
          className="discoveryContainer"
          initial={{ opacity: 0, scale: 0.9, filter: 'blur(20px)' }}
          whileInView={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
        >
          <Logo size={120} className="mb-4 mx-auto" />
          <div className="monolithKicker">Declassifying NoirSignal Protocol</div>
          <h1 className="monolithTitle">
            <span className="glow" aria-hidden="true">REDLINE</span>
            REDLINE
          </h1>
          <p className="monolithDesc">
            Ephemeral synchronization for the redacted web. 
            A study in zero-knowledge identity and symmetric secrecy.
          </p>
          <div className="dividerElite" />
        </Motion.div>

        {/* Global Pulsing Orbs (Enhanced) */}
        <div className="landingDecor">
          <Motion.div
            className="ringPulse"
            animate={{ opacity: [0.03, 0.1, 0.03], scale: [1, 1.5, 1] }}
            transition={{ duration: 10, repeat: Infinity, ease: 'linear' }}
          />
        </div>
      </section>

      {/* 02: THE SCHEMATIC LAYER */}
      <section className="schematicSection">
        <div className="diagnosticGrid" />
        <div className="discoveryContainer">
          
          {/* Schematic A: Identity Hashing */}
          <div className="schematicItem">
            <Motion.div 
              className="schematicText"
              initial={{ opacity: 0, x: -40 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: '-10% 0px' }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
            >
              <div className="schematicLabel">SYST // ARCHITECTURE // 01</div>
              <h2 className="schematicTitle">The Architecture <br />of Silence.</h2>
              <p className="schematicDesc">
                NoirSignal bypasses centralized identity vaults. Your presence is derived from a 
                locally salted secret key, transformed into a 256-bit hash. 
                What is never stored cannot be breached.
              </p>
            </Motion.div>
            <div className="schematicVisual">
              <IdentitySchematic />
            </div>
          </div>

          {/* Schematic B: Symmetric Link */}
          <div className="schematicItem">
            <div className="schematicVisual">
              <LinkSchematic />
            </div>
            <Motion.div 
              className="schematicText"
              initial={{ opacity: 0, x: 40 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: '-10% 0px' }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
            >
              <div className="schematicLabel">SYST // PROTOCOL // 02</div>
              <h2 className="schematicTitle">Symmetric Signal <br />Exchange.</h2>
              <p className="schematicDesc">
                Pairs are established through a high-fidelity realtime channel. 
                Encryption happens at the edge—synchronizing signals without 
                intermediate storage or metadata persistent logging.
              </p>
            </Motion.div>
          </div>

        </div>
      </section>

      {/* 03: TELEMETRY DIAGNOSTICS */}
      <section className="telemetrySection">
        <div className="discoveryContainer">
          <div className="monolithKicker mb-5">Link Quality Classification</div>
          <div className="telemetryGrid">
            <TelemetryCard 
              type="ok"
              title="STABLE SIGNAL"
              value="0.00ms JITTER"
              desc="Full synchronization active. Redline integrity at 100% capacity."
            />
            <TelemetryCard 
              type="warn"
              title="UNSTABLE ECHO"
              value="SYNC OFFSET"
              desc="Heartbeat variance detected. Protocol maintaining active connection."
            />
            <TelemetryCard 
              type="bad"
              title="CRITICAL LOSS"
              value="VOID PENDING"
              desc="Signal degradation imminent. Automated redaction sequence standby."
            />
          </div>
        </div>
      </section>

      {/* 04: THE VOID */}
      <section className="voidSection">
        <div className="voidBlur" />
        <div className="discoveryContainer">
          <Motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease: 'easeOut' }}
          >
            <h2 className="voidTitle">Embrace the Void.</h2>
            <p className="voidDesc">
              In a world that remembers everything, choose a platform that forgets. 
              Ephemerality isn't a feature—it's the only path to true sovereignty.
            </p>
            <div className="dividerElite" />
            <div className="monolithKicker" style={{ opacity: 0.3 }}>Redline Protocol Alpha • Terminal End</div>
          </Motion.div>
        </div>
      </section>
    </div>
  )
}

function TelemetryCard({ type, title, value, desc }) {
  return (
    <Motion.div 
      className="telemetryCard"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      whileHover={{ y: -5, borderColor: 'rgba(255, 45, 45, 0.4)' }}
    >
      <div className="telemetryHeader">
        <div className={`telemetryDot ${type}`} />
        <div className="telemetryTitle">{title}</div>
      </div>
      <div className="telemetryValue">{value}</div>
      <p className="telemetrySub">{desc}</p>
    </Motion.div>
  )
}

function IdentitySchematic() {
  return (
    <Motion.svg 
      viewBox="0 0 240 240" 
      className="schematicSvg"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true }}
    >
      {/* Outer Circle */}
      <Motion.circle 
        cx="120" cy="120" r="80" 
        stroke="rgba(255, 45, 45, 0.2)" 
        strokeWidth="1" fill="none"
        variants={{ hidden: { pathLength: 0 }, visible: { pathLength: 1 } }}
        transition={{ duration: 1.5, ease: 'easeInOut' }}
      />
      {/* Core Dot */}
      <Motion.circle 
        cx="120" cy="120" r="4" 
        fill="#ff2d2d"
        animate={{ scale: [1, 1.5, 1], opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 2, repeat: Infinity }}
      />
      {/* Hashing Rails */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, i) => (
        <Motion.line 
          key={angle}
          x1="120" y1="120"
          x2={120 + 70 * Math.cos(angle * Math.PI / 180)}
          y2={120 + 70 * Math.sin(angle * Math.PI / 180)}
          stroke="rgba(255, 45, 45, 0.4)"
          strokeWidth="2"
          strokeDasharray="4 4"
          variants={{ hidden: { pathLength: 0 }, visible: { pathLength: 1 } }}
          transition={{ duration: 1, delay: i * 0.1 }}
        />
      ))}
    </Motion.svg>
  )
}

function LinkSchematic() {
  return (
    <Motion.svg 
      viewBox="0 0 400 200" 
      className="schematicSvg"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true }}
    >
      {/* Node A */}
      <Motion.circle 
        cx="80" cy="100" r="10" 
        fill="rgba(255, 255, 255, 0.1)" stroke="#ff2d2d" strokeWidth="2"
      />
      {/* Node B */}
      <Motion.circle 
        cx="320" cy="100" r="10" 
        fill="rgba(255, 255, 255, 0.1)" stroke="#ff2d2d" strokeWidth="2"
      />
      {/* Connection Path */}
      <Motion.path 
        d="M 90 100 L 310 100"
        stroke="#ff2d2d"
        strokeWidth="2"
        fill="none"
        strokeDasharray="10 10"
        variants={{ 
          hidden: { pathLength: 0, opacity: 0 }, 
          visible: { pathLength: 1, opacity: 1 } 
        }}
        transition={{ duration: 2, ease: 'easeInOut' }}
      />
      {/* Data Pulse */}
      <Motion.circle 
        r="4" fill="#fff"
        animate={{ 
          cx: [90, 310, 90], 
          opacity: [0, 1, 0] 
        }}
        transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
      />
    </Motion.svg>
  )
}
