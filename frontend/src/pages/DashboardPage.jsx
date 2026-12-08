import { useState, useEffect, useCallback } from 'react'
import api from '../lib/api'
import Header from '../components/Header'
import SyncHub from '../components/SyncHub'
import TopUpModal from '../components/TopUpModal'
import DoodleBackground from '../components/DoodleBackground'
import TeamManagement from '../components/TeamManagement'

export default function DashboardPage({ serverInfo }) {
  const [coinBalance, setCoinBalance] = useState(0)
  const [loadingBalance, setLoadingBalance] = useState(true)
  const [showTopUp, setShowTopUp] = useState(false)
  const [showUpgradeModal, setShowUpgradeModal] = useState(false)
  const [companyName, setCompanyName] = useState('')
  const [upgrading, setUpgrading] = useState(false)
  const [activeTab, setActiveTab] = useState('sync') // 'sync' | 'team'

  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('klop_user') || '{}'))
  const storeName = user.store_name || (user.company_code ? user.company_code.split('-')[0] : null)

  const handleUpgrade = async (e) => {
    e.preventDefault()
    if (!companyName) return

    try {
      setUpgrading(true)
      const res = await api.post('/user/upgrade', { company_name: companyName })
      const updatedUser = { ...user, role: res.data.role, company_code: res.data.company_code }
      localStorage.setItem('klop_user', JSON.stringify(updatedUser))
      setUser(updatedUser)
      setShowUpgradeModal(false)
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to upgrade')
    } finally {
      setUpgrading(false)
    }
  }

  const fetchBalance = useCallback(async () => {
    try {
      setLoadingBalance(true)
      const res = await api.get('/user/balance')
      setCoinBalance(res.data.coin_balance)
    } catch {
      // 401 handled by interceptor
    } finally {
      setLoadingBalance(false)
    }
  }, [])

  useEffect(() => {
    fetchBalance()
  }, [fetchBalance])

  useEffect(() => {
    const MIDTRANS_CLIENT_KEY = import.meta.env.VITE_MIDTRANS_CLIENT_KEY || ''
    const SNAP_SCRIPT_URL = 'https://app.sandbox.midtrans.com/snap/snap.js'

    if (window.snap) return

    const existingScript = document.querySelector(`script[src="${SNAP_SCRIPT_URL}"]`)
    if (existingScript) return

    const script = document.createElement('script')
    script.src = SNAP_SCRIPT_URL
    script.setAttribute('data-client-key', MIDTRANS_CLIENT_KEY)
    script.async = true
    script.onload = () => console.log('[KLOP] Midtrans Snap script loaded.')
    script.onerror = () => console.error('[KLOP] Failed to load Midtrans Snap script.')
    document.head.appendChild(script)

    return () => {
      if (document.head.contains(script)) {
        document.head.removeChild(script)
      }
    }
  }, [])

  return (
    <div className="page-wrapper">
      <DoodleBackground />

      <Header
        coinBalance={coinBalance}
        loadingBalance={loadingBalance}
        onTopUp={() => setShowTopUp(true)}
        username={user.username}
        storeName={storeName}
        userRole={user.role}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        serverInfo={serverInfo}
      />

      <main className="dashboard-main">
        <div className="page-container">
          {user.role === 'owner' && (
            <div className="mobile-nav" role="tablist" aria-label="Navigasi mobile">
              <button
                type="button"
                className={`mobile-nav__btn ${activeTab === 'sync' ? 'mobile-nav__btn--active' : ''}`}
                onClick={() => setActiveTab('sync')}
              >
                Sync Hub
              </button>
              <button
                type="button"
                className={`mobile-nav__btn ${activeTab === 'team' ? 'mobile-nav__btn--active' : ''}`}
                onClick={() => setActiveTab('team')}
              >
                Manajemen Tim
              </button>
            </div>
          )}

          {user.role === 'owner' ? (
            <div className="owner-dashboard animate-fade-in">
              {activeTab === 'sync' ? (
                <SyncHub
                  coinBalance={coinBalance}
                  onBalanceUpdate={setCoinBalance}
                  onTopUp={() => setShowTopUp(true)}
                  userRole={user.role}
                />
              ) : (
                <TeamManagement isDark={serverInfo?.theme === 'dark'} />
              )}
            </div>
          ) : (
            <div className="casual-dashboard">
              <SyncHub
                coinBalance={coinBalance}
                onBalanceUpdate={setCoinBalance}
                onTopUp={() => setShowTopUp(true)}
                userRole={user.role}
              />

              {/* Single Clean Upgrade Banner */}
              <div className="upgrade-banner animate-slide-up">
                <div className="upgrade-banner__content">
                  <span className="upgrade-banner__tag">AKUN OWNER (GRATIS)</span>
                  <h3 className="upgrade-banner__title">
                    Punya Karyawan? Aktifkan Manajemen Tim & Auto-Sync
                  </h3>
                  <p className="upgrade-banner__desc">
                    Daftarkan usaha untuk mengatur radius geofence lokasi toko, data gaji karyawan, dan menarik presensi cabang otomatis.
                  </p>
                </div>
                <div className="upgrade-banner__action">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setShowUpgradeModal(true)}
                  >
                    Upgrade ke Owner
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Upgrade Modal */}
      {showUpgradeModal && (
        <div
          className="modal-backdrop"
          onClick={(e) => { if (e.target === e.currentTarget) setShowUpgradeModal(false) }}
        >
          <div className="modal animate-modal-in">
            <div className="modal__header">
              <div>
                <h3 className="modal__title">Daftarkan Usaha</h3>
                <p className="modal__subtitle">Masukkan nama usaha Anda untuk mendapatkan Company Code.</p>
              </div>
              <button className="modal__close" onClick={() => setShowUpgradeModal(false)} aria-label="Tutup">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="modal__body">
              <form onSubmit={handleUpgrade}>
                <div style={{ marginBottom: '1.25rem' }}>
                  <label className="input-label">Nama Usaha</label>
                  <input
                    type="text"
                    placeholder="misal: Toko Jaya"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="input-field"
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={upgrading}
                >
                  {upgrading ? 'Memproses...' : 'Daftar Usaha Sekarang'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      <TopUpModal
        isOpen={showTopUp}
        onClose={() => setShowTopUp(false)}
        onSuccess={fetchBalance}
      />
    </div>
  )
}
