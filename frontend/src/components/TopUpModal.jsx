import { useState } from 'react'
import api from '../lib/api'

const PACKAGES = [
  { id: 1, coins: 27, price: 15000, label: '27 Koin', priceLabel: 'Rp 15.000', perCoin: 'Rp 555 / koin', popular: false },
  { id: 2, coins: 50, price: 25000, label: '50 Koin', priceLabel: 'Rp 25.000', perCoin: 'Rp 500 / koin', popular: true },
  { id: 3, coins: 100, price: 45000, label: '100 Koin', priceLabel: 'Rp 45.000', perCoin: 'Rp 450 / koin', popular: false },
]

function CoinIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v10M9.5 9.5h5a1.5 1.5 0 0 1 0 3h-5a1.5 1.5 0 0 0 0 3h5" />
    </svg>
  )
}

export default function TopUpModal({ isOpen, onClose, onSuccess }) {
  const [loading, setLoading] = useState(false)
  const [selectedPkg, setSelectedPkg] = useState(null)
  const [error, setError] = useState('')

  if (!isOpen) return null

  const handleTopUp = async (pkg) => {
    setError('')
    setLoading(true)
    setSelectedPkg(pkg.id)

    try {
      const user = JSON.parse(localStorage.getItem('klop_user') || '{}')
      const userId = user.id

      if (!userId) {
        setError('Sesi login tidak valid. Silakan login ulang.')
        setLoading(false)
        setSelectedPkg(null)
        return
      }

      const res = await api.post('/payment/token', {
        user_id: userId,
        amount: pkg.price,
      })

      const { token, order_id } = res.data

      if (!window.snap) {
        setError('Midtrans Snap belum dimuat. Refresh halaman dan coba lagi.')
        setLoading(false)
        setSelectedPkg(null)
        return
      }

      window.snap.pay(token, {
        onSuccess: (result) => {
          console.log('[TopUp] Payment success:', result)
          alert(`Pembayaran berhasil! Order: ${order_id}. ${pkg.coins} koin akan ditambahkan ke akun Anda.`)
          onSuccess?.()
          onClose()
        },
        onPending: (result) => {
          console.log('[TopUp] Payment pending:', result)
          setError(`Pembayaran pending (Order: ${order_id}). Koin akan otomatis ditambahkan setelah pembayaran terkonfirmasi.`)
          setLoading(false)
          setSelectedPkg(null)
        },
        onError: (result) => {
          console.error('[TopUp] Payment error:', result)
          setError('Pembayaran gagal. Silakan coba lagi atau pilih metode pembayaran lain.')
          setLoading(false)
          setSelectedPkg(null)
        },
        onClose: () => {
          console.log('[TopUp] Snap popup closed by user.')
          setLoading(false)
          setSelectedPkg(null)
        },
      })
    } catch (err) {
      console.error('[TopUp] Error creating transaction:', err)
      setError(err.response?.data?.message || 'Gagal membuat transaksi. Periksa koneksi dan coba lagi.')
      setLoading(false)
      setSelectedPkg(null)
    }
  }

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="modal animate-modal-in">
        <div className="modal__header">
          <div>
            <h3 className="modal__title">Top Up Koin</h3>
            <p className="modal__subtitle">Pilih paket koin untuk sinkronisasi data</p>
          </div>
          <button
            id="btn-close-topup"
            className="modal__close"
            onClick={onClose}
            aria-label="Tutup"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="modal__body">
          {error && (
            <div className="alert alert--error animate-fade-in" style={{ marginBottom: 'var(--space-4)' }}>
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

          {PACKAGES.map((pkg) => (
            <button
              key={pkg.id}
              id={`btn-package-${pkg.id}`}
              type="button"
              onClick={() => handleTopUp(pkg)}
              disabled={loading}
              className={`package-card ${pkg.popular ? 'package-card--popular' : ''}`}
              style={{
                position: 'relative',
                opacity: loading && selectedPkg !== pkg.id ? 0.5 : 1,
              }}
            >
              <div className="package-card__left">
                <div className="package-card__icon">
                  <CoinIcon />
                </div>
                <div style={{ textAlign: 'left' }}>
                  <div className="package-card__name">{pkg.label}</div>
                  <div className="package-card__desc">
                    {Math.floor(pkg.coins / 3)}x sinkronisasi &middot; {pkg.perCoin}
                  </div>
                </div>
              </div>

              <div className="package-card__right">
                {pkg.popular && (
                  <span className="package-card__badge">PALING LARIS</span>
                )}
                <div className="package-card__price">{pkg.priceLabel}</div>
              </div>

              {loading && selectedPkg === pkg.id && (
                <div className="package-card__loading">
                  <svg className="spinner spinner--large" viewBox="0 0 24 24" fill="none" style={{ color: 'var(--color-action)' }}>
                    <circle style={{ opacity: 0.25 }} cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path style={{ opacity: 0.75 }} fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                </div>
              )}
            </button>
          ))}
        </div>

        <div className="modal__footer modal__footer--bar">
          <p className="modal__footer-text">
            Pembayaran diproses aman melalui Midtrans Sandbox
          </p>
        </div>
      </div>
    </div>
  )
}
