import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../lib/api'
import KlopLogo from '../components/KlopLogo'
import DoodleBackground from '../components/DoodleBackground'
import ServerBadge from '../components/ServerBadge'

export default function LoginPage({ serverInfo }) {
  const navigate = useNavigate()
  const [isRegister, setIsRegister] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)

    try {
      if (isRegister) {
        const res = await api.post('/auth/register', { username, password })
        setSuccess(res.data.message + ' -- Silakan login.')
        setIsRegister(false)
        setPassword('')
      } else {
        const res = await api.post('/auth/login', { username, password })
        localStorage.setItem('klop_token', res.data.token)
        localStorage.setItem('klop_user', JSON.stringify(res.data.user))
        navigate('/dashboard')
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Terjadi kesalahan jaringan.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <DoodleBackground />

      <div className="auth-shell animate-fade-in">
        {/* Left Showcase Panel */}
        <section className="auth-showcase">
          <div>
            <div className="auth-showcase__top">
              <KlopLogo size="lg" />
              <ServerBadge serverInfo={serverInfo} variant="login" />
            </div>
            <h1 className="auth-showcase__headline">
              Satukan data presensi dan payroll dalam satu alur kerja presisi.
            </h1>
            <p className="auth-showcase__lead">
              Kalkulasi gaji cepat dari file Excel/CSV maupun rekap absensi cabang, siap ekspor ke .xlsx.
            </p>
          </div>

          <div className="auth-bento">
            <div className="auth-bento__item">
              <div className="auth-bento__icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="8" y1="13" x2="16" y2="13" />
                  <line x1="8" y1="17" x2="16" y2="17" />
                </svg>
              </div>
              <div>
                <h3 className="auth-bento__title">Merge Excel & CSV Instan</h3>
                <p className="auth-bento__desc">Deteksi kolom otomatis dan pencocokan ID Karyawan tanpa rumus manual.</p>
              </div>
            </div>

            <div className="auth-bento__item">
              <div className="auth-bento__icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="10" r="3" />
                  <path d="M12 2C7.03 2 3 6.03 3 10c0 5.25 7.5 12 9 12s9-6.75 9-12c0-3.97-4.03-8-9-8z" />
                </svg>
              </div>
              <div>
                <h3 className="auth-bento__title">Geofence & Auto-Sync Owner</h3>
                <p className="auth-bento__desc">Tetapkan radius lokasi toko dan tarik data presensi tim langsung dari database.</p>
              </div>
            </div>

            <div className="auth-bento__item auth-bento__item--accent">
              <div className="auth-bento__stat">
                <span className="auth-bento__num">11</span>
                <span className="auth-bento__unit">KOIN GRATIS</span>
              </div>
              <div>
                <h3 className="auth-bento__title">Mulai Tanpa Hambatan</h3>
                <p className="auth-bento__desc">Bonus pendaftar baru dengan tarif tetap 3 koin per sinkronisasi penuh.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Right Form Panel */}
        <section className="auth-panel">
          <div className="auth-panel__header">
            <div className="auth-segmented" role="tablist" aria-label="Mode autentikasi">
              <button
                id="tab-login"
                type="button"
                role="tab"
                aria-selected={!isRegister}
                className={`auth-segmented__btn ${!isRegister ? 'auth-segmented__btn--active' : ''}`}
                onClick={() => { setIsRegister(false); setError(''); setSuccess('') }}
              >
                Masuk
              </button>
              <button
                id="tab-register"
                type="button"
                role="tab"
                aria-selected={isRegister}
                className={`auth-segmented__btn ${isRegister ? 'auth-segmented__btn--active' : ''}`}
                onClick={() => { setIsRegister(true); setError(''); setSuccess('') }}
              >
                Daftar Akun
              </button>
            </div>

            <h2 className="auth-panel__title">
              {isRegister ? 'Buat Akun Baru' : 'Selamat Datang Kembali'}
            </h2>
            <p className="auth-panel__subtitle">
              {isRegister
                ? 'Daftarkan username baru dan dapatkan 11 koin saldo awal.'
                : 'Masuk untuk mengakses panel sinkronisasi dan manajemen tim.'}
            </p>
          </div>

          {error && (
            <div className="alert alert--error animate-fade-in">
              <svg className="alert__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              <div>
                <p className="alert__title">{error}</p>
              </div>
            </div>
          )}

          {success && (
            <div className="alert alert--success animate-fade-in">
              <svg className="alert__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <div>
                <p className="alert__title">{success}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="login-form">
            <div>
              <label className="input-label" htmlFor="input-username">
                Username
              </label>
              <div className="input-icon-wrap">
                <svg className="input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <input
                  id="input-username"
                  type="text"
                  className="input-field input-field--icon"
                  placeholder="Masukkan username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoComplete="username"
                />
              </div>
            </div>

            <div>
              <label className="input-label" htmlFor="input-password">
                Password
              </label>
              <div className="input-icon-wrap">
                <svg className="input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <input
                  id="input-password"
                  type="password"
                  className="input-field input-field--icon"
                  placeholder="Masukkan password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                />
              </div>
            </div>

            <button
              id="btn-submit-auth"
              type="submit"
              disabled={loading}
              className="btn btn-primary"
              style={{ marginTop: 'var(--space-1)' }}
            >
              {loading ? (
                <span className="btn-inline-flex">
                  <svg className="spinner" viewBox="0 0 24 24" fill="none">
                    <circle style={{ opacity: 0.25 }} cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path style={{ opacity: 0.75 }} fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Memproses...
                </span>
              ) : isRegister ? 'Daftar & Klaim 11 Koin' : 'Masuk ke Workspace'}
            </button>
          </form>

          <div className="auth-panel__meta">
            <span>&copy; 2026 KLOP. Built for data harmony.</span>
          </div>
        </section>
      </div>
    </div>
  )
}
