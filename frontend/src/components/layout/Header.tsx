import { LogOut, Server, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/stores/auth'
import { api } from '@/services/api'
import toast from 'react-hot-toast'

export function Header() {
  const { user, clearAuth } = useAuthStore()

  const handleLogout = async () => {
    try {
      await api.auth.logout()
    } catch (error) {
      // Continue with logout even if API fails
      console.error('Logout API error:', error)
    }
    clearAuth()
    toast.success('Logged out successfully')
  }

  return (
    <header className="h-14 bg-card border-b border-border flex items-center justify-between px-4">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-semibold text-foreground">K8s Dashboard</h1>
      </div>

      <div className="flex items-center gap-4">
        {user && (
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <User className="h-4 w-4" />
              <span>{user.username}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Server className="h-4 w-4" />
              <span>{user.hostname}</span>
            </div>
          </div>
        )}

        <Button
          variant="ghost"
          size="sm"
          onClick={handleLogout}
          className="text-muted-foreground hover:text-foreground"
        >
          <LogOut className="h-4 w-4 mr-2" />
          Logout
        </Button>
      </div>
    </header>
  )
}
