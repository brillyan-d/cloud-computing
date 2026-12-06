export default function SummaryCard({ label, value, color, subtitle, accent }) {
  return (
    <div className={`stat-card ${accent ? `stat-card--${accent}` : ''}`}>
      <div className="stat-card__top">
        <span className="stat-card__label">{label}</span>
        {subtitle && <span className="stat-card__tag">{subtitle}</span>}
      </div>
      <div className="stat-card__value" style={color ? { color } : undefined}>
        {value}
      </div>
    </div>
  )
}
