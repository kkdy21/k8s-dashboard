import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { User, Lock, Server, Key, CloudCog } from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import { GradientButton } from '@/components/ui/gradient-button'
import * as Tabs from '@radix-ui/react-tabs'
import * as Checkbox from '@radix-ui/react-checkbox'
import { CheckIcon } from '@radix-ui/react-icons'
import { useAuthStore } from '@/stores/auth'
import { api } from '@/services/api'
import toast from 'react-hot-toast'

export function LoginPage() {
  const navigate = useNavigate()
  const setAuth = useAuthStore(state => state.setAuth)
  const [loading, setLoading] = useState(false)
  const [authMethod, setAuthMethod] = useState('password')
  const [rememberMe, setRememberMe] = useState(false)

  const [formData, setFormData] = useState({
    hostname: '3.34.204.78',
    port: 51022,
    username: 'rowan@mz.co.kr',
    password: '',
    privateKey: '',
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const payload = {
        ...formData,
        port: Number(formData.port),
        password: authMethod === 'password' ? formData.password : undefined,
        private_key: authMethod === 'key' ? formData.privateKey : undefined,
        remember_me: rememberMe,
      }

      const response = await api.auth.login(payload)

      setAuth(response.access_token, response.session_id, {
        username: formData.username,
        hostname: formData.hostname,
      })

      toast.success('Successfully connected to Kubernetes cluster!')
      navigate('/')
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to connect')
    } finally {
      setLoading(false)
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value,
    }))
  }

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden">
      {/* Animated Background */}
      <div className="absolute inset-0 animated-gradient opacity-40" />

      {/* Floating orbs */}
      <motion.div
        className="absolute top-20 left-20 w-72 h-72 bg-purple-500 rounded-full filter blur-3xl opacity-30"
        animate={{
          x: [0, 100, 0],
          y: [0, -100, 0],
        }}
        transition={{
          duration: 20,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      <motion.div
        className="absolute bottom-20 right-20 w-96 h-96 bg-pink-500 rounded-full filter blur-3xl opacity-30"
        animate={{
          x: [0, -100, 0],
          y: [0, 100, 0],
        }}
        transition={{
          duration: 25,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-md mx-4"
      >
        <GlassCard className="p-8">
          <div className="text-center mb-8">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", duration: 0.5 }}
              className="inline-flex items-center justify-center w-20 h-20 mb-4 rounded-2xl gradient-primary"
            >
              <CloudCog className="w-10 h-10 text-white" />
            </motion.div>
            <h1 className="text-3xl font-bold text-gradient mb-2">K8s Dashboard</h1>
            <p className="text-muted-foreground">Kubernetes 클러스터에 연결</p>
            <p className="text-xs text-yellow-500 mt-2">
              실제 SSH 서버 주소를 입력해주세요 (예: bastion 서버 IP)
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground/80">SSH Hostname</label>
              <div className="relative">
                <Server className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  name="hostname"
                  value={formData.hostname}
                  onChange={handleInputChange}
                  className="w-full pl-10 pr-3 py-2 bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:border-primary/50 focus:bg-white/10 transition-all"
                  placeholder="예: bastion.example.com 또는 192.168.1.100"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground/80">Username</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="text"
                    name="username"
                    value={formData.username}
                    onChange={handleInputChange}
                    className="w-full pl-10 pr-3 py-2 bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:border-primary/50 focus:bg-white/10 transition-all"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground/80">Port</label>
                <input
                  type="number"
                  name="port"
                  value={formData.port}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:border-primary/50 focus:bg-white/10 transition-all"
                  required
                />
              </div>
            </div>

            <Tabs.Root value={authMethod} onValueChange={setAuthMethod}>
              <Tabs.List className="grid grid-cols-2 gap-2 p-1 bg-white/5 rounded-lg">
                <Tabs.Trigger
                  value="password"
                  className="flex items-center justify-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all data-[state=active]:bg-white/10 data-[state=active]:text-primary"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Password
                </Tabs.Trigger>
                <Tabs.Trigger
                  value="key"
                  className="flex items-center justify-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all data-[state=active]:bg-white/10 data-[state=active]:text-primary"
                >
                  <Key className="w-3.5 h-3.5" />
                  Private Key
                </Tabs.Trigger>
              </Tabs.List>

              <Tabs.Content value="password" className="mt-4 space-y-2">
                <label className="text-sm font-medium text-foreground/80">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleInputChange}
                    className="w-full pl-10 pr-3 py-2 bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:border-primary/50 focus:bg-white/10 transition-all"
                    placeholder="Enter password"
                    required={authMethod === 'password'}
                  />
                </div>
              </Tabs.Content>

              <Tabs.Content value="key" className="mt-4 space-y-2">
                <label className="text-sm font-medium text-foreground/80">Private Key</label>
                <textarea
                  name="privateKey"
                  value={formData.privateKey}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:border-primary/50 focus:bg-white/10 transition-all h-32 resize-none"
                  placeholder="Paste your private key here..."
                  required={authMethod === 'key'}
                />
              </Tabs.Content>
            </Tabs.Root>

            <div className="flex items-center gap-2 mt-4">
              <Checkbox.Root
                className="flex items-center justify-center w-5 h-5 bg-white/5 border border-white/20 rounded"
                checked={rememberMe}
                onCheckedChange={(checked) => setRememberMe(checked as boolean)}
              >
                <Checkbox.Indicator>
                  <CheckIcon className="w-4 h-4 text-primary" />
                </Checkbox.Indicator>
              </Checkbox.Root>
              <label className="text-sm text-foreground/80">Remember connection details</label>
            </div>

            <GradientButton
              type="submit"
              size="lg"
              isLoading={loading}
              className="w-full mt-6"
              icon={<CloudCog className="w-5 h-5" />}
            >
              {loading ? 'Connecting...' : 'Connect to Cluster'}
            </GradientButton>
          </form>

          <div className="mt-6 text-center">
            <p className="text-xs text-muted-foreground">
              Secure SSH connection with automatic keep-alive
            </p>
          </div>
        </GlassCard>
      </motion.div>
    </div>
  )
}