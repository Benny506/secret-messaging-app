import { motion as Motion } from 'motion/react'

/**
 * NoirSignal "Redline Core" Logo
 * A minimalist pulsing circle intersected by the symmetric Redline.
 * @param {number} size - Square dimension in px
 * @param {boolean} glow - Whether to apply the Protocol Red glow
 * @param {string} className - Optional override
 */
export default function Logo({ size = 32, glow = true, className = '' }) {
  return (
    <div 
      className={`logoContainer ${className}`} 
      style={{ width: size, height: size, position: 'relative' }}
    >
      <Motion.svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ width: '100%', height: '100%' }}
      >
        {/* Core Glow (Optional) */}
        {glow && (
          <defs>
            <filter id="logoGlow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="6" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>
        )}

        {/* Outer Ring */}
        <Motion.circle
          cx="50" cy="50" r="42"
          stroke="var(--accent-red)"
          strokeWidth="2.5"
          strokeOpacity="0.2"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.5, ease: 'easeInOut' }}
        />

        {/* The Redline (Left) */}
        <Motion.path
          d="M 12 50 L 40 50"
          stroke="var(--accent-red)"
          strokeWidth="6"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ delay: 0.4, duration: 0.8 }}
        />

        {/* The Redline (Right) */}
        <Motion.path
          d="M 60 50 L 88 50"
          stroke="var(--accent-red)"
          strokeWidth="6"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ delay: 0.4, duration: 0.8 }}
        />

        {/* Central Pulse Core */}
        <Motion.circle
          cx="50" cy="50" r="10"
          fill="var(--accent-red)"
          filter={glow ? 'url(#logoGlow)' : 'none'}
          animate={{ 
            scale: [1, 1.25, 1],
            opacity: [0.7, 1, 0.7]
          }}
          transition={{ 
            duration: 2.5, 
            repeat: Infinity, 
            ease: 'easeInOut' 
          }}
        />

        {/* Orbit Pulse */}
        <Motion.circle
          cx="50" cy="50" r="22"
          stroke="var(--accent-red)"
          strokeWidth="0.5"
          strokeDasharray="2 6"
          animate={{ rotate: 360 }}
          transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
        />
      </Motion.svg>
    </div>
  )
}
