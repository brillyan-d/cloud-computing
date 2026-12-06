// ============================================
// KlopLogo — Modern Architectural Brand Mark
// Palette: #FFDB58, #CC9900, #17171F
// ============================================

export default function KlopLogo({ size = 'sm', showTagline = false }) {
  const isLarge = size === 'lg'

  return (
    <div className={`klop-logo ${isLarge ? 'klop-logo--lg' : 'klop-logo--sm'}`}>
      <div className="klop-logo__mark" aria-hidden="true">
        <svg
          width={isLarge ? 34 : 22}
          height={isLarge ? 34 : 22}
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect x="3" y="5" width="11" height="11" rx="3" fill="#17171F" />
          <rect x="18" y="16" width="11" height="11" rx="3" fill="#CC9900" />
          <path
            d="M14 10.5H20.5C22.1569 10.5 23.5 11.8431 23.5 13.5V16"
            stroke="#17171F"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M18 21.5H11.5C9.84315 21.5 8.5 20.1569 8.5 18.5V16"
            stroke="#CC9900"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="klop-logo__copy">
        <span className="klop-logo__text">KLOP</span>
        {(isLarge || showTagline) && (
          <span className="klop-logo__tagline">
            Sync datanya, beres gajinya
          </span>
        )}
      </div>
    </div>
  )
}
