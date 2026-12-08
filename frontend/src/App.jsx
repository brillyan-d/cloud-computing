import { useState, useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import LoginPage from './pages/LoginPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'

function App() {
  const [serverInfo, setServerInfo] = useState(null)

  useEffect(() => {
    let active = true

    const fetchServerInfo = async () => {
      try {
        const res = await fetch('/api/server-info', { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        if (!active) return

        const theme = String(data?.theme || '').trim().toLowerCase() === 'dark' ? 'dark' : 'light'
        document.documentElement.setAttribute('data-theme', theme)
        setServerInfo({
          server: data?.server || '',
          theme,
        })
      } catch {
        if (active) {
          document.documentElement.setAttribute('data-theme', 'light')
        }
      }
    }

    fetchServerInfo()
    return () => {
      active = false
    }
  }, [])

  return (
    <Routes>
      <Route path="/login" element={<LoginPage serverInfo={serverInfo} />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage serverInfo={serverInfo} />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

export default App
