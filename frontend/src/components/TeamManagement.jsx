import { useState, useEffect } from 'react'
import api from '../lib/api'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { MapContainer, TileLayer, Marker, Circle, useMapEvents } from 'react-leaflet'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

function MapController({ lat, lng, setPosition }) {
  const map = useMapEvents({
    click(e) {
      setPosition([e.latlng.lat, e.latlng.lng])
    },
  })

  useEffect(() => {
    if (lat !== null && lng !== null && !isNaN(lat) && !isNaN(lng)) {
      map.flyTo([lat, lng], 16, { animate: true })
    }
  }, [lat, lng, map])

  return null
}

export default function TeamManagement({ isDark = false }) {
  const [employees, setEmployees] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [filterText, setFilterText] = useState('')

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [salary, setSalary] = useState('')
  const [position, setPosition] = useState('')

  const [editingEmployee, setEditingEmployee] = useState(null)
  const [editUsername, setEditUsername] = useState('')
  const [editPassword, setEditPassword] = useState('')
  const [editSalary, setEditSalary] = useState('')
  const [editPosition, setEditPosition] = useState('')

  const [storeLat, setStoreLat] = useState(null)
  const [storeLong, setStoreLong] = useState(null)
  const [radiusMeters, setRadiusMeters] = useState('100')
  const [geoLoading, setGeoLoading] = useState(false)
  const [geoSuccess, setGeoSuccess] = useState('')
  const [geoError, setGeoError] = useState('')

  const [searchQuery, setSearchQuery] = useState('')
  const [isSearching, setIsSearching] = useState(false)

  const fetchEmployees = async () => {
    try {
      setLoading(true)
      const res = await api.get('/owner/employees')
      setEmployees(res.data)
    } catch {
      setError('Gagal memuat daftar tim')
    } finally {
      setLoading(false)
    }
  }

  const fetchGeofence = async () => {
    try {
      const res = await api.get('/owner/geofence')
      if (res.data.store_lat && res.data.store_lat !== 'null') setStoreLat(parseFloat(res.data.store_lat))
      if (res.data.store_long && res.data.store_long !== 'null') setStoreLong(parseFloat(res.data.store_long))
      if (res.data.radius_meters && res.data.radius_meters !== 'null') setRadiusMeters(String(res.data.radius_meters))
    } catch {
      // Silently ignore
    }
  }

  useEffect(() => {
    fetchEmployees()
    fetchGeofence()
  }, [])

  const handleSearchLocation = async (e) => {
    e.preventDefault()
    if (!searchQuery) return
    setIsSearching(true)
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}`)
      const data = await res.json()
      if (data && data.length > 0) {
        const { lat, lon } = data[0]
        const pLat = parseFloat(lat)
        const pLon = parseFloat(lon)
        if (!isNaN(pLat) && !isNaN(pLon)) {
          setStoreLat(pLat)
          setStoreLong(pLon)
        }
      } else {
        alert('Lokasi tidak ditemukan.')
      }
    } catch {
      alert('Gagal mencari lokasi.')
    } finally {
      setIsSearching(false)
    }
  }

  const handleSaveGeofence = async (e) => {
    e.preventDefault()
    setGeoError('')
    setGeoSuccess('')

    if (storeLat === null || storeLong === null) {
      setGeoError('Silakan pilih lokasi di peta terlebih dahulu.')
      return
    }

    const lat = parseFloat(storeLat)
    const lon = parseFloat(storeLong)
    const rad = parseInt(radiusMeters) || 100

    if (rad < 10 || rad > 500) {
      setGeoError('Radius harus antara 10 dan 500 meter.')
      return
    }

    try {
      setGeoLoading(true)
      await api.put('/owner/geofence', {
        store_lat: lat,
        store_long: lon,
        radius_meters: rad,
      })
      setGeoSuccess('Lokasi geofence berhasil disimpan! Semua karyawan otomatis diperbarui.')
      setTimeout(() => setGeoSuccess(''), 4000)
    } catch (err) {
      setGeoError(err.response?.data?.message || 'Gagal menyimpan lokasi geofence')
    } finally {
      setGeoLoading(false)
    }
  }

  const handleAddEmployee = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    try {
      await api.post('/owner/employees', {
        username,
        password,
        monthly_salary: salary.replace(/\D/g, ''),
        position,
      })
      setSuccess('Karyawan berhasil ditambahkan!')
      setUsername('')
      setPassword('')
      setSalary('')
      setPosition('')
      fetchEmployees()
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal menambahkan karyawan')
    }
  }

  const formatRupiah = (num) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(num)
  }

  const handleSalaryChange = (e) => {
    const raw = e.target.value.replace(/\D/g, '')
    if (!raw) {
      setSalary('')
      return
    }
    setSalary(new Intl.NumberFormat('id-ID').format(raw))
  }

  const handleEditSalaryChange = (e) => {
    const raw = e.target.value.replace(/\D/g, '')
    if (!raw) {
      setEditSalary('')
      return
    }
    setEditSalary(new Intl.NumberFormat('id-ID').format(raw))
  }

  const handleEditClick = (emp) => {
    setEditingEmployee(emp)
    setEditUsername(emp.username)
    setEditPassword('')
    setEditSalary(new Intl.NumberFormat('id-ID').format(emp.monthly_salary))
    setEditPosition(emp.position || '')
    setError('')
    setSuccess('')
  }

  const handleDeleteClick = async (empId) => {
    if (!window.confirm('Yakin ingin menghapus karyawan ini secara permanen?')) return
    try {
      await api.delete(`/owner/employees/${empId}`)
      setSuccess('Karyawan berhasil dihapus!')
      fetchEmployees()
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal menghapus karyawan')
    }
  }

  const handleSaveEdit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    try {
      await api.put(`/owner/employees/${editingEmployee.id}`, {
        username: editUsername,
        password: editPassword || undefined,
        monthly_salary: editSalary.replace(/\D/g, ''),
        position: editPosition,
      })
      setSuccess('Data karyawan berhasil diupdate!')
      setEditingEmployee(null)
      fetchEmployees()
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal mengupdate karyawan')
    }
  }

  const filteredEmployees = employees.filter((emp) => {
    const q = filterText.trim().toLowerCase()
    if (!q) return true
    return (
      emp.username?.toLowerCase().includes(q) ||
      emp.position?.toLowerCase().includes(q) ||
      String(emp.id).includes(q)
    )
  })

  const totalPayroll = employees.reduce((sum, emp) => sum + (Number(emp.monthly_salary) || 0), 0)

  return (
    <div className="team-management animate-fade-in">
      <div className="team-bento">
        {/* Geofence Card */}
        <section className="panel-card">
          <div className="panel-card__header">
            <div>
              <h3 className="panel-card__title">Lokasi Geofence Toko</h3>
              <p className="panel-card__desc">
                Klik langsung pada peta atau cari alamat. Karyawan di luar radius tidak dapat Clock-In/Out.
              </p>
            </div>
          </div>

          <div className="panel-card__body">
            {geoError && (
              <div className="alert alert--error animate-fade-in" style={{ marginBottom: 'var(--space-3)' }}>
                <svg className="alert__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="15" y1="9" x2="9" y2="15" />
                  <line x1="9" y1="9" x2="15" y2="15" />
                </svg>
                <div>
                  <p className="alert__title">Gagal</p>
                  <p className="alert__text">{geoError}</p>
                </div>
              </div>
            )}
            {geoSuccess && (
              <div className="alert alert--success animate-fade-in" style={{ marginBottom: 'var(--space-3)' }}>
                <svg className="alert__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
                <div>
                  <p className="alert__title">Berhasil</p>
                  <p className="alert__text">{geoSuccess}</p>
                </div>
              </div>
            )}

            <form onSubmit={handleSearchLocation} className="map-search-bar">
              <input
                type="text"
                className="input-field"
                placeholder="Cari nama jalan, gedung, atau kota..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button type="submit" className="btn btn-ghost" disabled={isSearching}>
                {isSearching ? 'Mencari...' : 'Cari'}
              </button>
            </form>

            <div className="map-container-frame">
              <MapContainer
                center={[-6.200000, 106.816666]}
                zoom={13}
                style={{ height: '100%', width: '100%', zIndex: 1 }}
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <MapController
                  lat={storeLat}
                  lng={storeLong}
                  setPosition={(pos) => { setStoreLat(pos[0]); setStoreLong(pos[1]) }}
                />
                {storeLat !== null && storeLong !== null && !isNaN(storeLat) && !isNaN(storeLong) && (
                  <Marker position={[storeLat, storeLong]} />
                )}
                {storeLat !== null && storeLong !== null && !isNaN(storeLat) && !isNaN(storeLong) && (
                  <Circle
                    center={[storeLat, storeLong]}
                    radius={parseInt(radiusMeters) || 100}
                    pathOptions={{
                      color: isDark ? '#38BDF8' : '#CC9900',
                      fillColor: isDark ? '#7DD3FC' : '#FFDB58',
                      fillOpacity: 0.22,
                      weight: 2.5,
                    }}
                  />
                )}
              </MapContainer>
            </div>

            <form onSubmit={handleSaveGeofence} className="geofence-controls">
              <div className="geofence-controls__coords">
                <span className="coord-label">KOORDINAT</span>
                <span className="coord-value">
                  {storeLat !== null && storeLong !== null
                    ? `${storeLat.toFixed(5)}, ${storeLong.toFixed(5)}`
                    : 'Klik peta untuk memilih titik'}
                </span>
              </div>

              <div className="geofence-controls__actions">
                <div>
                  <label className="input-label" htmlFor="radius-input" style={{ marginBottom: '4px' }}>
                    Radius (10-500m)
                  </label>
                  <input
                    id="radius-input"
                    type="number"
                    min="10"
                    max="500"
                    className="input-field"
                    value={radiusMeters}
                    onChange={(e) => setRadiusMeters(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={geoLoading} id="save-geofence-btn">
                  {geoLoading ? 'Menyimpan...' : 'Simpan Lokasi'}
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* Add Employee Card */}
        <section className="panel-card panel-card--warm">
          <div className="panel-card__header">
            <div>
              <h3 className="panel-card__title">Tambah Karyawan</h3>
              <p className="panel-card__desc">
                Buat akun akses mobile karyawan sekaligus tentukan jabatan dan gaji bulanannya.
              </p>
            </div>
          </div>

          <div className="panel-card__body">
            {error && (
              <div className="alert alert--error animate-fade-in" style={{ marginBottom: 'var(--space-4)' }}>
                <svg className="alert__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="15" y1="9" x2="9" y2="15" />
                  <line x1="9" y1="9" x2="15" y2="15" />
                </svg>
                <div>
                  <p className="alert__title">Gagal</p>
                  <p className="alert__text">{error}</p>
                </div>
              </div>
            )}
            {success && (
              <div className="alert alert--success animate-fade-in" style={{ marginBottom: 'var(--space-4)' }}>
                <svg className="alert__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
                <div>
                  <p className="alert__title">Berhasil</p>
                  <p className="alert__text">{success}</p>
                </div>
              </div>
            )}

            <form onSubmit={handleAddEmployee} className="employee-form">
              <div className="form-grid-2">
                <div>
                  <label className="input-label">Nama / Username</label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="Masukkan username..."
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="input-label">Password</label>
                  <input
                    type="password"
                    className="input-field"
                    placeholder="Password login"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div>
                  <label className="input-label">Jabatan</label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="Staff IT, Kasir..."
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="input-label">Gaji Bulanan (Rp)</label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="3.500.000"
                    value={salary}
                    onChange={handleSalaryChange}
                    required
                  />
                </div>
              </div>

              <div className="form-note-box">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="16" x2="12" y2="12" />
                  <line x1="12" y1="8" x2="12.01" y2="8" />
                </svg>
                <span>Karyawan otomatis terhubung ke Company Code dan titik geofence toko Anda.</span>
              </div>

              <button type="submit" className="btn btn-primary">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                Tambah Karyawan
              </button>
            </form>
          </div>
        </section>
      </div>

      {/* Directory Card */}
      <section className="card" style={{ marginTop: 'var(--space-5)' }}>
        <div className="directory-header">
          <h3 className="panel-card__title" style={{ marginBottom: 0 }}>Daftar Karyawan</h3>

          <div className="directory-header__right">
            <div className="directory-summary">
              <span className="summary-chip">{employees.length} Karyawan</span>
              <span className="summary-chip summary-chip--gold">Total Payroll: {formatRupiah(totalPayroll)}</span>
            </div>
            <input
              type="text"
              className="input-field directory-search"
              placeholder="Filter nama atau jabatan..."
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-secondary)', padding: 'var(--space-4) 0' }}>Memuat data karyawan...</p>
        ) : filteredEmployees.length === 0 ? (
          <div className="empty-directory">
            {employees.length === 0 ? 'Belum ada karyawan terdaftar.' : 'Tidak ada karyawan yang cocok dengan pencarian.'}
          </div>
        ) : (
          <div className="data-table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Karyawan</th>
                  <th>Jabatan</th>
                  <th>Gaji Bulanan</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmployees.map((emp) => (
                  <tr key={emp.id}>
                    <td className="cell-mono">#{emp.id}</td>
                    <td>
                      <div className="emp-cell">
                        <span className="emp-avatar">{emp.username?.charAt(0)?.toUpperCase() || 'K'}</span>
                        <span className="emp-name">{emp.username}</span>
                      </div>
                    </td>
                    <td>
                      <span className="position-chip">{emp.position || '-'}</span>
                    </td>
                    <td className="cell-highlight cell-mono">{formatRupiah(emp.monthly_salary)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => handleEditClick(emp)}
                          className="btn btn-ghost btn-table-action"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(emp.id)}
                          className="btn btn-danger-ghost btn-table-action"
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Edit Employee Modal */}
      {editingEmployee && (
        <div
          className="modal-backdrop"
          onClick={(e) => { if (e.target === e.currentTarget) setEditingEmployee(null) }}
        >
          <div className="modal animate-modal-in">
            <div className="modal__header">
              <div>
                <h3 className="modal__title">Edit Karyawan</h3>
                <p className="modal__subtitle">Ubah data karyawan atau kosongkan password jika tidak ingin diubah.</p>
              </div>
              <button className="modal__close" onClick={() => setEditingEmployee(null)} aria-label="Tutup">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div className="modal__body">
              <form onSubmit={handleSaveEdit}>
                <div style={{ marginBottom: '1rem' }}>
                  <label className="input-label">Username</label>
                  <input
                    type="text"
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    className="input-field"
                    required
                  />
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <label className="input-label">Password Baru (Opsional)</label>
                  <input
                    type="password"
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    className="input-field"
                    placeholder="Biarkan kosong jika tidak diubah"
                  />
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <label className="input-label">Jabatan</label>
                  <input
                    type="text"
                    value={editPosition}
                    onChange={(e) => setEditPosition(e.target.value)}
                    className="input-field"
                    required
                  />
                </div>
                <div style={{ marginBottom: '1.25rem' }}>
                  <label className="input-label">Gaji Bulanan (Rp)</label>
                  <input
                    type="text"
                    value={editSalary}
                    onChange={handleEditSalaryChange}
                    className="input-field"
                    required
                  />
                </div>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button type="button" className="btn btn-ghost" onClick={() => setEditingEmployee(null)} style={{ flex: 1 }}>
                    Batal
                  </button>
                  <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                    Simpan Perubahan
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
