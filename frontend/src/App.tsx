import { useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import { LoginPage } from '@/pages/LoginPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { PodsPage } from '@/pages/PodsPage'
import { LogsPage } from '@/pages/LogsPage'
import { ServicesPage } from '@/pages/ServicesPage'
import { DeploymentsPage } from '@/pages/DeploymentsPage'
import { ConfigMapsPage } from '@/pages/ConfigMapsPage'
import { SecretsPage } from '@/pages/SecretsPage'
import { EventsPage } from '@/pages/EventsPage'
import { NodesPage } from '@/pages/NodesPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { Layout } from '@/components/layout/Layout'
import { useAuthStore } from '@/stores/auth'
import { useThemeStore } from '@/stores/theme'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore(state => state.isAuthenticated)

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return <Layout>{children}</Layout>
}

function App() {
  const theme = useThemeStore(state => state.theme)

  // Apply theme on initial load
  useEffect(() => {
    const root = document.documentElement
    if (theme === 'dark') {
      root.classList.add('dark')
      root.classList.remove('light')
    } else {
      root.classList.add('light')
      root.classList.remove('dark')
    }
  }, [theme])

  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pods"
            element={
              <ProtectedRoute>
                <PodsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/logs/:namespace/:pod"
            element={
              <ProtectedRoute>
                <LogsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/services"
            element={
              <ProtectedRoute>
                <ServicesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/deployments"
            element={
              <ProtectedRoute>
                <DeploymentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/configmaps"
            element={
              <ProtectedRoute>
                <ConfigMapsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/secrets"
            element={
              <ProtectedRoute>
                <SecretsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/events"
            element={
              <ProtectedRoute>
                <EventsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/nodes"
            element={
              <ProtectedRoute>
                <NodesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </Router>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: 'rgba(0, 0, 0, 0.8)',
            color: '#fff',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
          },
        }}
      />
    </QueryClientProvider>
  )
}

export default App
