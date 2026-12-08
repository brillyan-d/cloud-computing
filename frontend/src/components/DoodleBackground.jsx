// ============================================
// GeometricBackground — Architectural Grid & Glow
// Palette: #F8F8FF, #EFECE6, #FFDB58, #CC9900
// ============================================

export default function DoodleBackground() {
  return (
    <div className="ambient-bg" aria-hidden="true">
      <div className="ambient-bg__band" />
      <div className="ambient-bg__orb ambient-bg__orb--top" />
      <div className="ambient-bg__orb ambient-bg__orb--bottom" />
      <svg
        className="ambient-bg__grid"
        width="100%"
        height="100%"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="arch-grid"
            width="48"
            height="48"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 48 0 L 0 0 0 48"
              fill="none"
              stroke="var(--grid-line-color, #C4BBA8)"
              strokeWidth="1"
            />
            <circle cx="0" cy="0" r="1.6" fill="var(--grid-dot-color, #CC9900)" opacity="0.48" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#arch-grid)" />
      </svg>
    </div>
  )
}
