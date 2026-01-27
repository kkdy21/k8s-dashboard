import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Server, User, Lock, Key, Loader2 } from 'lucide-react'
import { api } from '@/services/api'
import { useAuthStore } from '@/stores/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import toast from 'react-hot-toast'

interface AppConfig {
  defaultLogin?: {
    hostname?: string
    port?: number
    username?: string
  }
}

export function LoginPage() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((state) => state.setAuth)

  const [authMethod, setAuthMethod] = useState<'password' | 'key'>('password')
  const [isLoading, setIsLoading] = useState(false)
  const [formData, setFormData] = useState({
    hostname: '',
    port: 22,
    username: '',
    password: '',
    privateKey: '',
  })

  // Load config on mount
  useEffect(() => {
    fetch('/config.json')
      .then((res) => res.json())
      .then((config: AppConfig) => {
        if (config.defaultLogin) {
          setFormData((prev) => ({
            ...prev,
            hostname: config.defaultLogin?.hostname || prev.hostname,
            port: config.defaultLogin?.port || prev.port,
            username: config.defaultLogin?.username || prev.username,
          }))
        }
      })
      .catch((err) => {
        console.warn('Failed to load config.json:', err)
      })
  }, [])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'port' ? parseInt(value) || 22 : value,
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      const response = await api.auth.login({
        hostname: formData.hostname,
        port: formData.port,
        username: formData.username,
        password: authMethod === 'password' ? formData.password : undefined,
        private_key: authMethod === 'key' ? formData.privateKey : undefined,
        remember_me: true,
      })

      setAuth(response.access_token, response.session_id, {
        username: formData.username,
        hostname: formData.hostname,
      })

      toast.success('Connected successfully')
      navigate('/')
    } catch (error: any) {
      const message = error.response?.data?.detail || 'Connection failed'
      toast.error(message)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">K8s Dashboard</CardTitle>
          <CardDescription>
            Connect to your Kubernetes cluster via SSH
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Server info */}
            <div className="space-y-3">
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="text-sm font-medium mb-1.5 block">Hostname</label>
                  <div className="relative">
                    <Server className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      name="hostname"
                      value={formData.hostname}
                      onChange={handleInputChange}
                      placeholder="192.168.1.100"
                      className="pl-9"
                      required
                    />
                  </div>
                </div>
                <div className="w-24">
                  <label className="text-sm font-medium mb-1.5 block">Port</label>
                  <Input
                    name="port"
                    type="number"
                    value={formData.port}
                    onChange={handleInputChange}
                    min={1}
                    max={65535}
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium mb-1.5 block">Username</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    name="username"
                    value={formData.username}
                    onChange={handleInputChange}
                    placeholder="root"
                    className="pl-9"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Auth method tabs */}
            <Tabs value={authMethod} onValueChange={(v) => setAuthMethod(v as 'password' | 'key')}>
              <TabsList className="w-full">
                <TabsTrigger value="password" className="flex-1">
                  <Lock className="h-4 w-4 mr-2" />
                  Password
                </TabsTrigger>
                <TabsTrigger value="key" className="flex-1">
                  <Key className="h-4 w-4 mr-2" />
                  Private Key
                </TabsTrigger>
              </TabsList>

              <TabsContent value="password" className="mt-3">
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    name="password"
                    type="password"
                    value={formData.password}
                    onChange={handleInputChange}
                    placeholder="Enter password"
                    className="pl-9"
                  />
                </div>
              </TabsContent>

              <TabsContent value="key" className="mt-3">
                <textarea
                  name="privateKey"
                  value={formData.privateKey}
                  onChange={handleInputChange}
                  placeholder="-----BEGIN OPENSSH PRIVATE KEY-----&#10;...&#10;-----END OPENSSH PRIVATE KEY-----"
                  className="w-full h-32 px-3 py-2 text-sm font-mono bg-transparent border border-input rounded-md resize-none focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </TabsContent>
            </Tabs>

            {/* Submit button */}
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Connecting...
                </>
              ) : (
                'Connect'
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
