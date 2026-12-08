import { useNavigate } from 'react-router-dom'
import KlopLogo from './KlopLogo'
import ServerBadge from './ServerBadge'

export default function Header({
  coinBalance,
  loadingBalance,
  onTopUp,
  username,
  storeName,
  userRole,
  activeTab,
  onTabChange,
  serverInfo,
}) {
  const navigate = useNavigate()

  const handleLogout = () => {
    localStorage.removeItem('klop_token')
    localStorage.removeItem('klop_user')
    navigate('/login')
  }

  return (
    <header className="app-header">
      <div className="app-header__inner">
        <div className="app-header__left">
          <div className="app-header__brand">
            <KlopLogo size="sm" />
            <ServerBadge serverInfo={serverInfo} variant="navbar" />
          </div>

          {userRole === 'owner' && onTabChange && (
            <nav className="header-nav" aria-label="Navigasi utama">
              <button
                type="button"
                className={`header-nav__btn ${activeTab === 'sync' ? 'header-nav__btn--active' : ''}`}
                onClick={() => onTabChange('sync')}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M23 4v6h-6" />
                  <path d="M1 20v-6h6" />
                  <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                </svg>
                Sync Hub
              </button>
              <button
                type="button"
                className={`header-nav__btn ${activeTab === 'team' ? 'header-nav__btn--active' : ''}`}
                onClick={() => onTabChange('team')}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                Manajemen Tim
              </button>
            </nav>
          )}
        </div>

        <div className="app-header__actions">
          {storeName && (
            <span className="user-store-badge" title="Nama Usaha">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
              {storeName.toUpperCase()}
            </span>
          )}

          <div className="wallet-pill">
            <div className="wallet-pill__balance">
              <span className="wallet-pill__icon">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v10M9.5 9.5h5a1.5 1.5 0 0 1 0 3h-5a1.5 1.5 0 0 0 0 3h5" />
                </svg>
              </span>
              <span className="wallet-pill__value">
                {loadingBalance ? '...' : `${coinBalance} Koin`}
              </span>
            </div>
            <button
              id="btn-topup"
              type="button"
              className="btn btn-topup"
              onClick={onTopUp}
            >
              + Top Up
            </button>
          </div>

          <div className="user-area">
            <div className="user-avatar">
              {username?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="user-meta">
              <span className="user-name">{username}</span>
              <span className="user-role-label">{userRole === 'owner' ? 'Owner' : 'Personal'}</span>
            </div>
            <button
              id="btn-logout"
              type="button"
              className="btn btn-danger-ghost"
              onClick={handleLogout}
              title="Keluar dari akun"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}
