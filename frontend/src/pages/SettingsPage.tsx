import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Settings,
  Sun,
  Moon,
  Bell,
  Shield,
  Database,
  Trash2,
  Download,
  Upload,
  LogOut
} from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import * as Switch from '@radix-ui/react-switch'
import { useThemeStore } from '@/stores/theme'
import { useAuthStore } from '@/stores/auth'
import { api } from '@/services/api'
import toast from 'react-hot-toast'

export function SettingsPage() {
  const navigate = useNavigate()
  const { theme, toggleTheme } = useThemeStore()
  const { user, clearAuth } = useAuthStore()
  const [notifications, setNotifications] = useState(true)
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [compactView, setCompactView] = useState(false)

  const handleLogout = async () => {
    await api.auth.logout()
    clearAuth()
    navigate('/login')
  }

  const handleClearCache = () => {
    localStorage.removeItem('selectedNamespace')
    toast.success('Cache cleared successfully')
  }

  const handleExportSettings = () => {
    const settings = {
      theme,
      notifications,
      autoRefresh,
      compactView,
      selectedNamespace: localStorage.getItem('selectedNamespace')
    }
    const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'k8s-dashboard-settings.json'
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Settings exported')
  }

  return (
    <div className="min-h-screen p-6 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-gradient mb-2">Settings</h1>
        <p className="text-muted-foreground">Configure your dashboard preferences</p>
      </div>

      {/* Connection Info */}
      <GlassCard className="p-6 mb-6">
        <div className="flex items-center gap-3 mb-4">
          <Shield className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-semibold">Connection</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white/5 rounded-lg p-4">
            <p className="text-sm text-muted-foreground mb-1">Connected Host</p>
            <p className="font-medium font-mono">{user?.hostname || 'Not connected'}</p>
          </div>
          <div className="bg-white/5 rounded-lg p-4">
            <p className="text-sm text-muted-foreground mb-1">Username</p>
            <p className="font-medium">{user?.username || 'N/A'}</p>
          </div>
        </div>
      </GlassCard>

      {/* Appearance */}
      <GlassCard className="p-6 mb-6">
        <div className="flex items-center gap-3 mb-4">
          <Sun className="w-5 h-5 text-yellow-400" />
          <h2 className="text-lg font-semibold">Appearance</h2>
        </div>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {theme === 'dark' ? (
                <Moon className="w-5 h-5 text-blue-400" />
              ) : (
                <Sun className="w-5 h-5 text-yellow-400" />
              )}
              <div>
                <p className="font-medium">Dark Mode</p>
                <p className="text-sm text-muted-foreground">Toggle between light and dark theme</p>
              </div>
            </div>
            <Switch.Root
              checked={theme === 'dark'}
              onCheckedChange={toggleTheme}
              className="w-11 h-6 bg-white/10 rounded-full relative data-[state=checked]:bg-primary transition-colors"
            >
              <Switch.Thumb className="block w-5 h-5 bg-white rounded-full transition-transform translate-x-0.5 data-[state=checked]:translate-x-[22px]" />
            </Switch.Root>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Compact View</p>
              <p className="text-sm text-muted-foreground">Use smaller spacing and fonts</p>
            </div>
            <Switch.Root
              checked={compactView}
              onCheckedChange={setCompactView}
              className="w-11 h-6 bg-white/10 rounded-full relative data-[state=checked]:bg-primary transition-colors"
            >
              <Switch.Thumb className="block w-5 h-5 bg-white rounded-full transition-transform translate-x-0.5 data-[state=checked]:translate-x-[22px]" />
            </Switch.Root>
          </div>
        </div>
      </GlassCard>

      {/* Notifications */}
      <GlassCard className="p-6 mb-6">
        <div className="flex items-center gap-3 mb-4">
          <Bell className="w-5 h-5 text-green-400" />
          <h2 className="text-lg font-semibold">Notifications</h2>
        </div>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Enable Notifications</p>
              <p className="text-sm text-muted-foreground">Show toast notifications for events</p>
            </div>
            <Switch.Root
              checked={notifications}
              onCheckedChange={setNotifications}
              className="w-11 h-6 bg-white/10 rounded-full relative data-[state=checked]:bg-primary transition-colors"
            >
              <Switch.Thumb className="block w-5 h-5 bg-white rounded-full transition-transform translate-x-0.5 data-[state=checked]:translate-x-[22px]" />
            </Switch.Root>
          </div>
        </div>
      </GlassCard>

      {/* Data & Refresh */}
      <GlassCard className="p-6 mb-6">
        <div className="flex items-center gap-3 mb-4">
          <Database className="w-5 h-5 text-purple-400" />
          <h2 className="text-lg font-semibold">Data & Refresh</h2>
        </div>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Auto Refresh</p>
              <p className="text-sm text-muted-foreground">Automatically refresh data periodically</p>
            </div>
            <Switch.Root
              checked={autoRefresh}
              onCheckedChange={setAutoRefresh}
              className="w-11 h-6 bg-white/10 rounded-full relative data-[state=checked]:bg-primary transition-colors"
            >
              <Switch.Thumb className="block w-5 h-5 bg-white rounded-full transition-transform translate-x-0.5 data-[state=checked]:translate-x-[22px]" />
            </Switch.Root>
          </div>

          <div className="flex flex-wrap gap-3 pt-4 border-t border-white/10">
            <button
              onClick={handleClearCache}
              className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Clear Cache
            </button>
            <button
              onClick={handleExportSettings}
              className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg transition-colors"
            >
              <Download className="w-4 h-4" />
              Export Settings
            </button>
          </div>
        </div>
      </GlassCard>

      {/* Danger Zone */}
      <GlassCard className="p-6 border-red-500/30">
        <div className="flex items-center gap-3 mb-4">
          <LogOut className="w-5 h-5 text-red-400" />
          <h2 className="text-lg font-semibold text-red-400">Danger Zone</h2>
        </div>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Logging out will disconnect your SSH session and clear all local data.
          </p>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </GlassCard>

      {/* Version Info */}
      <div className="mt-8 text-center text-sm text-muted-foreground">
        <p>K8s Dashboard v1.0.0</p>
        <p className="mt-1">Built with React, FastAPI, and Radix UI</p>
      </div>
    </div>
  )
}
