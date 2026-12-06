import { useState, useRef } from 'react'
import * as XLSX from 'xlsx'
import api from '../lib/api'
import UploadZone from './UploadZone'
import SummaryCard from './SummaryCard'

function readFileAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target.result)
    reader.onerror = () => reject(new Error(`Failed to read file: ${file.name}`))
    reader.readAsArrayBuffer(file)
  })
}

function parseExcelFile(buffer) {
  const workbook = XLSX.read(buffer, { type: 'array' })
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
  return XLSX.utils.sheet_to_json(firstSheet)
}

function normalizeHeader(header) {
  return String(header).toLowerCase().trim().replace(/[^a-z0-9]/g, '')
}

function findColumn(headers, possibleNames) {
  for (const header of headers) {
    const norm = normalizeHeader(header)
    for (const name of possibleNames) {
      if (norm.includes(normalizeHeader(name))) {
        return header
      }
    }
  }
  return null
}

const COLUMN_ALIASES = {
  employeeIdAttendance: ['id karyawan', 'idkaryawan', 'employee id', 'employeeid', 'nik', 'id'],
  hoursWorked:          ['total jam kerja', 'totaljamkerja', 'jam kerja', 'jamkerja', 'total hours', 'hours worked', 'hours', 'jam'],
  employeeIdPayroll:    ['id karyawan', 'idkaryawan', 'employee id', 'employeeid', 'nik', 'id'],
  employeeName:         ['nama', 'name', 'nama karyawan', 'employee name', 'namakaryawan', 'full name'],
  ratePerHour:          ['gaji per jam', 'gajiperjam', 'rate', 'hourly rate', 'hourlyrate', 'rate per hour', 'rateperhour', 'gaji'],
}

function harmonize(attendanceData, payrollData) {
  const headersA = Object.keys(attendanceData[0])
  const headersP = Object.keys(payrollData[0])

  const colIdA = findColumn(headersA, COLUMN_ALIASES.employeeIdAttendance)
  const colHours = findColumn(headersA, COLUMN_ALIASES.hoursWorked)
  const colIdP = findColumn(headersP, COLUMN_ALIASES.employeeIdPayroll)
  const colName = findColumn(headersP, COLUMN_ALIASES.employeeName)
  const colRate = findColumn(headersP, COLUMN_ALIASES.ratePerHour)

  if (!colIdA) throw new Error(`Column "Employee ID" not found in Attendance file. Available columns: ${headersA.join(', ')}`)
  if (!colHours) throw new Error(`Column "Hours Worked" not found in Attendance file. Available columns: ${headersA.join(', ')}`)
  if (!colIdP) throw new Error(`Column "Employee ID" not found in Payroll Master file. Available columns: ${headersP.join(', ')}`)
  if (!colName) throw new Error(`Column "Employee Name" not found in Payroll Master file. Available columns: ${headersP.join(', ')}`)
  if (!colRate) throw new Error(`Column "Rate per Hour" not found in Payroll Master file. Available columns: ${headersP.join(', ')}`)

  const payrollMap = new Map()
  for (const row of payrollData) {
    const id = String(row[colIdP]).trim()
    payrollMap.set(id, {
      name: row[colName],
      ratePerHour: Number(row[colRate]) || 0,
    })
  }

  const result = []
  let matched = 0
  let unmatched = 0

  for (const row of attendanceData) {
    const id = String(row[colIdA]).trim()
    const hoursWorked = Number(row[colHours]) || 0
    const payrollInfo = payrollMap.get(id)

    if (payrollInfo) {
      const finalSalary = hoursWorked * payrollInfo.ratePerHour
      result.push({
        'ID Karyawan': id,
        'Nama': payrollInfo.name,
        'Total Jam Kerja': hoursWorked,
        'Gaji per Jam': payrollInfo.ratePerHour,
        'Total Gaji': finalSalary,
      })
      matched++
    } else {
      result.push({
        'ID Karyawan': id,
        'Nama': '(Tidak ditemukan)',
        'Total Jam Kerja': hoursWorked,
        'Gaji per Jam': 0,
        'Total Gaji': 0,
      })
      unmatched++
    }
  }

  return { result, matched, unmatched }
}

function buildResultWorkbook(data) {
  const worksheet = XLSX.utils.json_to_sheet(data)
  const colWidths = Object.keys(data[0]).map((key) => ({
    wch: Math.max(key.length, ...data.map((r) => String(r[key]).length)) + 2,
  }))
  worksheet['!cols'] = colWidths
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Hasil Sinkronisasi')
  return workbook
}

function formatBytes(bytes) {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const SYNC_STEPS = [
  { id: 'parse', label: 'Baca Sumber Data', desc: 'Validasi header & struktur baris' },
  { id: 'merge', label: 'Harmonisasi ID', desc: 'Cocokkan presensi & tarif per jam' },
  { id: 'deduct', label: 'Verifikasi Koin', desc: 'Otorisasi saldo & potong 3 koin' },
  { id: 'export', label: 'Susun Excel (.xlsx)', desc: 'Siapkan preview dan unduhan' },
]

export default function SyncHub({ coinBalance, onBalanceUpdate, onTopUp, userRole }) {
  const [fileAttendance, setFileAttendance] = useState(null)
  const [filePayroll, setFilePayroll] = useState(null)
  const [fileAttendanceName, setFileAttendanceName] = useState('')
  const [filePayrollName, setFilePayrollName] = useState('')
  const [fileAttendanceSize, setFileAttendanceSize] = useState('')
  const [filePayrollSize, setFilePayrollSize] = useState('')
  const [processing, setProcessing] = useState(false)
  const [currentStep, setCurrentStep] = useState(-1)
  const [resultReady, setResultReady] = useState(false)
  const [resultWorkbook, setResultWorkbook] = useState(null)
  const [resultPreview, setResultPreview] = useState([])
  const [syncError, setSyncError] = useState('')
  const [syncStats, setSyncStats] = useState(null)

  const inputRefA = useRef(null)
  const inputRefP = useRef(null)

  const handleFileChange = (setter, nameSetter, sizeSetter) => (e) => {
    const file = e.target.files[0]
    if (file) {
      setter(file)
      nameSetter(file.name)
      sizeSetter(formatBytes(file.size))
      resetResults()
    }
  }

  const removeFile = (setter, nameSetter, sizeSetter, inputRef) => () => {
    setter(null)
    nameSetter('')
    sizeSetter('')
    if (inputRef?.current) inputRef.current.value = ''
    resetResults()
  }

  const resetResults = () => {
    setResultReady(false)
    setResultWorkbook(null)
    setResultPreview([])
    setSyncError('')
    setSyncStats(null)
    setCurrentStep(-1)
  }

  const handleReset = () => {
    setFileAttendance(null)
    setFilePayroll(null)
    setFileAttendanceName('')
    setFilePayrollName('')
    setFileAttendanceSize('')
    setFilePayrollSize('')
    if (inputRefA.current) inputRefA.current.value = ''
    if (inputRefP.current) inputRefP.current.value = ''
    resetResults()
  }

  const formatRupiah = (num) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(num)
  }

  const handleSync = async () => {
    setSyncError('')
    setProcessing(true)
    setCurrentStep(0)

    try {
      if (coinBalance < 3) {
        setSyncError(`Koin tidak cukup! Saldo Anda: ${coinBalance} koin. Dibutuhkan minimal 3 koin. Silakan top up terlebih dahulu.`)
        setProcessing(false)
        setCurrentStep(-1)
        return
      }

      setCurrentStep(0)
      const [bufAttendance, bufPayroll] = await Promise.all([
        readFileAsArrayBuffer(fileAttendance),
        readFileAsArrayBuffer(filePayroll),
      ])

      const dataAttendance = parseExcelFile(bufAttendance)
      const dataPayroll = parseExcelFile(bufPayroll)

      if (dataAttendance.length === 0) {
        throw new Error('File Presensi kosong atau format tidak dikenali. Pastikan file memiliki header.')
      }
      if (dataPayroll.length === 0) {
        throw new Error('File Master Gaji kosong atau format tidak dikenali. Pastikan file memiliki header.')
      }

      setCurrentStep(1)
      await new Promise((r) => setTimeout(r, 300))
      const { result, matched, unmatched } = harmonize(dataAttendance, dataPayroll)

      if (result.length === 0) {
        throw new Error('Tidak ada data yang berhasil di-merge. Periksa kolom ID pada kedua file.')
      }

      setCurrentStep(2)
      let deductRes
      try {
        deductRes = await api.post('/user/deduct')
      } catch (err) {
        if (err.response?.status === 400) {
          throw new Error(`Koin tidak cukup! Saldo Anda: ${coinBalance} koin. Dibutuhkan minimal 3 koin.`)
        }
        throw err
      }
      onBalanceUpdate(deductRes.data.newBalance)

      setCurrentStep(3)
      await new Promise((r) => setTimeout(r, 200))
      const workbook = buildResultWorkbook(result)

      setResultWorkbook(workbook)
      setResultPreview(result.slice(0, 10))
      setSyncStats({ total: result.length, matched, unmatched })
      setResultReady(true)
      setCurrentStep(4)

    } catch (err) {
      setSyncError(err.response?.data?.message || err.message || 'Gagal memproses file.')
    } finally {
      setProcessing(false)
    }
  }

  const handleAutoSync = async () => {
    setSyncError('')
    setProcessing(true)
    setCurrentStep(0)

    try {
      if (coinBalance < 3) {
        setSyncError(`Koin tidak cukup! Saldo Anda: ${coinBalance} koin. Dibutuhkan minimal 3 koin. Silakan top up terlebih dahulu.`)
        setProcessing(false)
        setCurrentStep(-1)
        return
      }

      setCurrentStep(0)
      const res = await api.get('/sync/auto')
      const { result, matched, unmatched } = res.data

      if (result.length === 0) {
        throw new Error('Tidak ada data karyawan/presensi yang ditemukan.')
      }

      setCurrentStep(1)
      await new Promise((r) => setTimeout(r, 300))

      setCurrentStep(2)
      let deductRes
      try {
        deductRes = await api.post('/user/deduct')
      } catch (err) {
        if (err.response?.status === 400) {
          throw new Error(`Koin tidak cukup! Saldo Anda: ${coinBalance} koin. Dibutuhkan minimal 3 koin.`)
        }
        throw err
      }
      onBalanceUpdate(deductRes.data.newBalance)

      setCurrentStep(3)
      await new Promise((r) => setTimeout(r, 200))
      const workbook = buildResultWorkbook(result)

      setResultWorkbook(workbook)
      setResultPreview(result.slice(0, 10))
      setSyncStats({ total: result.length, matched, unmatched })
      setResultReady(true)
      setCurrentStep(4)

    } catch (err) {
      setSyncError(err.response?.data?.message || err.message || 'Gagal auto-sync.')
    } finally {
      setProcessing(false)
    }
  }

  const handleDownload = () => {
    if (resultWorkbook) {
      XLSX.writeFile(resultWorkbook, 'KLOP_Hasil_Sinkronisasi.xlsx')
    }
  }

  const canSync = fileAttendance && filePayroll && coinBalance >= 3 && !processing && !resultReady
  const insufficientCoins = fileAttendance && filePayroll && coinBalance < 3

  return (
    <div className="synchub">
      <div className="sync-bento">
        {/* Left Main Workbench */}
        <section className="panel-card">
          <div className="panel-card__header">
            <div>
              <h2 className="panel-card__title">
                {userRole === 'owner' ? 'Auto-Sync Cabang' : 'Sync Hub'}
              </h2>
              <p className="panel-card__desc">
                {userRole === 'owner'
                  ? 'Tarik rekap jam kerja karyawan dari aplikasi mobile cabang dan hitung gaji secara otomatis.'
                  : 'Unggah file Presensi dan Master Gaji untuk mencocokkan ID Karyawan dan menghitung total gaji.'}
              </p>
            </div>
            <span className="cost-pill">3 KOIN / SYNC</span>
          </div>

          <div className="panel-card__body">
            {userRole === 'owner' ? (
              <div className="autosync-flow">
                <div className="autosync-flow__nodes">
                  <div className="flow-node">
                    <span className="flow-node__step">01</span>
                    <div className="flow-node__title">Database Presensi</div>
                    <div className="flow-node__sub">Rekap jam kerja mobile karyawan</div>
                  </div>
                  <div className="flow-node__arrow" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </div>
                  <div className="flow-node">
                    <span className="flow-node__step">02</span>
                    <div className="flow-node__title">Master Gaji Tim</div>
                    <div className="flow-node__sub">Tarif & data karyawan terdaftar</div>
                  </div>
                  <div className="flow-node__arrow" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </div>
                  <div className="flow-node flow-node--highlight">
                    <span className="flow-node__step">03</span>
                    <div className="flow-node__title">Laporan .xlsx</div>
                    <div className="flow-node__sub">Kalkulasi gaji bersih siap unduh</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="upload-grid">
                <UploadZone
                  id="file-attendance"
                  title="Data Presensi"
                  description="Rekap jam kerja per karyawan"
                  columns={['ID Karyawan', 'Total Jam Kerja']}
                  fileName={fileAttendanceName}
                  fileSize={fileAttendanceSize}
                  onChange={handleFileChange(setFileAttendance, setFileAttendanceName, setFileAttendanceSize)}
                  onRemove={removeFile(setFileAttendance, setFileAttendanceName, setFileAttendanceSize, inputRefA)}
                  inputRef={inputRefA}
                />

                <UploadZone
                  id="file-payroll"
                  title="Master Gaji"
                  description="Daftar tarif upah per jam"
                  columns={['ID Karyawan', 'Nama', 'Gaji/Jam']}
                  fileName={filePayrollName}
                  fileSize={filePayrollSize}
                  onChange={handleFileChange(setFilePayroll, setFilePayrollName, setFilePayrollSize)}
                  onRemove={removeFile(setFilePayroll, setFilePayrollName, setFilePayrollSize, inputRefP)}
                  inputRef={inputRefP}
                />
              </div>
            )}

            {(userRole === 'owner' ? (coinBalance < 3 && !resultReady) : insufficientCoins) && (
              <div className="alert alert--warning animate-fade-in" style={{ marginTop: 'var(--space-4)', marginBottom: 0 }}>
                <svg className="alert__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                <div>
                  <p className="alert__title">Koin tidak cukup</p>
                  <p className="alert__text">
                    Dibutuhkan minimal 3 koin. Saldo saat ini: {coinBalance} koin.{' '}
                    <button type="button" className="btn-link" onClick={onTopUp}>
                      Top up sekarang
                    </button>
                  </p>
                </div>
              </div>
            )}

            {syncError && (
              <div className="alert alert--error animate-fade-in" style={{ marginTop: 'var(--space-4)', marginBottom: 0 }}>
                <svg className="alert__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="15" y1="9" x2="9" y2="15" />
                  <line x1="9" y1="9" x2="15" y2="15" />
                </svg>
                <div>
                  <p className="alert__title">Gagal Sinkronisasi</p>
                  <p className="alert__text">{syncError}</p>
                </div>
              </div>
            )}
          </div>

          <div className="panel-card__footer">
            <span className="footer-hint">
              {resultReady
                ? 'Sinkronisasi selesai. File siap diunduh.'
                : userRole === 'owner'
                  ? 'Sumber data cabang terhubung otomatis.'
                  : canSync
                    ? 'Kedua berkas valid dan siap diproses.'
                    : 'Unggah file Presensi dan Master Gaji untuk memulai.'}
            </span>

            <div className="panel-card__cta">
              {!resultReady ? (
                userRole === 'owner' ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleAutoSync}
                    disabled={processing || coinBalance < 3}
                  >
                    {processing ? (
                      <span className="btn-inline-flex">
                        <svg className="spinner" viewBox="0 0 24 24" fill="none">
                          <circle style={{ opacity: 0.25 }} cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path style={{ opacity: 0.75 }} fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        Memproses Auto-Sync...
                      </span>
                    ) : (
                      'Tarik Data & Hitung Gaji'
                    )}
                  </button>
                ) : (
                  <button
                    id="btn-sync"
                    type="button"
                    className="btn btn-primary"
                    onClick={handleSync}
                    disabled={!canSync}
                  >
                    {processing ? (
                      <span className="btn-inline-flex">
                        <svg className="spinner" viewBox="0 0 24 24" fill="none">
                          <circle style={{ opacity: 0.25 }} cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path style={{ opacity: 0.75 }} fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        Memproses Sinkronisasi...
                      </span>
                    ) : (
                      <span className="btn-inline-flex">
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M23 4v6h-6" />
                          <path d="M1 20v-6h6" />
                          <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                        </svg>
                        Start Sync
                      </span>
                    )}
                  </button>
                )
              ) : (
                <div className="panel-card__cta-row">
                  <button
                    id="btn-new-sync"
                    type="button"
                    className="btn btn-ghost"
                    onClick={handleReset}
                  >
                    Sync Ulang
                  </button>
                  <button
                    id="btn-download"
                    type="button"
                    className="btn btn-success"
                    onClick={handleDownload}
                  >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    Download Hasil (.xlsx)
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right Sidebar: Pipeline + Formula */}
        <aside className="sidebar-card">
          <div className="sidebar-card__head">
            <span className="sidebar-card__eyebrow">ALUR PROSES</span>
            <span className={`pipeline-status ${processing ? 'pipeline-status--running' : resultReady ? 'pipeline-status--done' : ''}`}>
              {processing ? 'BERJALAN' : resultReady ? 'SELESAI' : 'SIAP'}
            </span>
          </div>

          <div className="pipeline-list">
            {SYNC_STEPS.map((step, i) => {
              const isDone = resultReady || (currentStep > i)
              const isActive = processing && currentStep === i
              return (
                <div
                  key={step.id}
                  className={`pipeline-step ${isDone ? 'pipeline-step--done' : isActive ? 'pipeline-step--active' : ''}`}
                >
                  <div className="pipeline-step__num">
                    {isDone ? (
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    ) : isActive ? (
                      <svg className="spinner" viewBox="0 0 24 24" fill="none" style={{ width: 13, height: 13 }}>
                        <circle style={{ opacity: 0.25 }} cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path style={{ opacity: 0.75 }} fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                    ) : (
                      <span>{i + 1}</span>
                    )}
                  </div>
                  <div>
                    <div className="pipeline-step__title">{step.label}</div>
                    <div className="pipeline-step__desc">{step.desc}</div>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="spec-formula">
            <span>Rumus Gaji:</span> Total Jam Kerja x Gaji per Jam
          </div>
        </aside>
      </div>

      {/* Results Section */}
      {resultReady && syncStats && (
        <section className="results-section animate-slide-up">
          <div className="stat-grid">
            <SummaryCard label="Total Baris Diproses" value={syncStats.total} accent="neutral" />
            <SummaryCard label="ID Karyawan Cocok" value={syncStats.matched} color="var(--color-success)" accent="success" />
            <SummaryCard label="Tidak Ditemukan" value={syncStats.unmatched} color="var(--color-danger)" accent="danger" />
          </div>

          <div className="card">
            <div className="results-header">
              <div>
                <h3 className="results-title">Preview Hasil Sinkronisasi</h3>
                <p className="results-subtitle">Menampilkan 10 baris pertama dari {syncStats.total} data yang diproses</p>
              </div>
            </div>

            <div className="data-table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    {resultPreview.length > 0 && Object.keys(resultPreview[0]).map((key) => (
                      <th key={key}>{key}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {resultPreview.map((row, i) => (
                    <tr key={i}>
                      {Object.values(row).map((val, j) => (
                        <td
                          key={j}
                          className={j === Object.keys(row).length - 1 ? 'cell-highlight' : ''}
                        >
                          {typeof val === 'number' && j >= 3 ? formatRupiah(val) : val}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
