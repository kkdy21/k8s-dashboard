import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Cloud,
  Server,
  Box,
  Activity,
  AlertCircle,
  CheckCircle,
  Clock,
  RefreshCw,
  LogOut
} from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import { api } from '@/services/api'
import { useAuthStore } from '@/stores/auth'
import { useNavigate } from 'react-router-dom'
import type { PodInfo } from '@/types/api'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend
} from 'recharts'

interface ClusterStats {
  totalNodes: number
  totalPods: number
  runningPods: number
  pendingPods: number
  failedPods: number
  totalNamespaces: number
}

export function DashboardPage() {
  const navigate = useNavigate()
  const { user, clearAuth } = useAuthStore()
  const [stats, setStats] = useState<ClusterStats>({
    totalNodes: 0,
    totalPods: 0,
    runningPods: 0,
    pendingPods: 0,
    failedPods: 0,
    totalNamespaces: 0
  })

  const { data: clusterInfo, isLoading: clusterLoading, refetch: refetchCluster, isFetching: isFetchingCluster } = useQuery({
    queryKey: ['cluster-info'],
    queryFn: api.kubernetes.getClusterInfo,
    refetchInterval: 30000 // Refresh every 30 seconds
  })

  const { data: namespaces, refetch: refetchNamespaces, isFetching: isFetchingNamespaces } = useQuery({
    queryKey: ['namespaces'],
    queryFn: api.kubernetes.getNamespaces,
    refetchInterval: 30000
  })

  const { data: pods, refetch: refetchPods, isFetching: isFetchingPods } = useQuery({
    queryKey: ['pods'],
    queryFn: () => api.kubernetes.getPods('default'),
    refetchInterval: 10000
  })

  const isFetching = isFetchingCluster || isFetchingNamespaces || isFetchingPods

  const handleRefresh = () => {
    refetchCluster()
    refetchNamespaces()
    refetchPods()
  }

  useEffect(() => {
    if (clusterInfo && namespaces && pods) {
      const runningPods = pods.filter((p: PodInfo) => p.status === 'Running').length
      const pendingPods = pods.filter((p: PodInfo) => p.status === 'Pending').length
      const failedPods = pods.filter((p: PodInfo) => p.status === 'Failed').length

      setStats({
        totalNodes: clusterInfo.node_count || 0,
        totalPods: pods.length,
        runningPods,
        pendingPods,
        failedPods,
        totalNamespaces: namespaces.length
      })
    }
  }, [clusterInfo, namespaces, pods])

  const handleLogout = async () => {
    await api.auth.logout()
    clearAuth()
    navigate('/login')
  }

  const podStatusData = [
    { name: 'Running', value: stats.runningPods, color: '#10b981' },
    { name: 'Pending', value: stats.pendingPods, color: '#f59e0b' },
    { name: 'Failed', value: stats.failedPods, color: '#ef4444' }
  ]

  const resourceData = [
    { name: 'CPU', used: 65, total: 100 },
    { name: 'Memory', used: 72, total: 100 },
    { name: 'Storage', used: 45, total: 100 }
  ]

  const timeSeriesData = [
    { time: '00:00', pods: 45, cpu: 60, memory: 70 },
    { time: '04:00', pods: 52, cpu: 65, memory: 72 },
    { time: '08:00', pods: 61, cpu: 70, memory: 75 },
    { time: '12:00', pods: 58, cpu: 68, memory: 73 },
    { time: '16:00', pods: 65, cpu: 72, memory: 78 },
    { time: '20:00', pods: 55, cpu: 66, memory: 74 },
    { time: '24:00', pods: 50, cpu: 62, memory: 71 }
  ]

  return (
    <div className="min-h-screen p-6 relative">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-purple-900/20 via-transparent to-pink-900/20" />

      {/* Header */}
      <div className="relative z-10 mb-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-4xl font-bold text-gradient mb-2">Kubernetes Dashboard</h1>
            <p className="text-muted-foreground">
              Connected to <span className="text-primary font-medium">{user?.hostname}</span> as {user?.username}
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => navigate('/pods')}
              className="flex items-center gap-2 px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 transition-colors"
            >
              <Box className="w-5 h-5" />
              <span>Pods</span>
            </button>
            <button
              onClick={handleRefresh}
              className="p-3 rounded-xl bg-white/5 hover:bg-white/10 transition-colors"
              title="Refresh"
            >
              <RefreshCw className={`w-5 h-5 ${isFetching ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={handleLogout}
              className="p-3 rounded-xl bg-white/5 hover:bg-white/10 transition-colors"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div
        >
          <GlassCard className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Total Nodes</p>
                <p className="text-3xl font-bold">{stats.totalNodes}</p>
              </div>
              <div className="p-3 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20">
                <Server className="w-6 h-6 text-cyan-400" />
              </div>
            </div>
          </GlassCard>
        </div>

        <div
        >
          <GlassCard className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Namespaces</p>
                <p className="text-3xl font-bold">{stats.totalNamespaces}</p>
              </div>
              <div className="p-3 rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20">
                <Box className="w-6 h-6 text-pink-400" />
              </div>
            </div>
          </GlassCard>
        </div>

        <div
        >
          <GlassCard className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Total Pods</p>
                <p className="text-3xl font-bold">{stats.totalPods}</p>
              </div>
              <div className="p-3 rounded-xl bg-gradient-to-br from-green-500/20 to-emerald-500/20">
                <Activity className="w-6 h-6 text-emerald-400" />
              </div>
            </div>
          </GlassCard>
        </div>

        <div
        >
          <GlassCard className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Health Score</p>
                <p className="text-3xl font-bold">
                  {stats.totalPods > 0
                    ? Math.round((stats.runningPods / stats.totalPods) * 100)
                    : 0}%
                </p>
              </div>
              <div className="p-3 rounded-xl bg-gradient-to-br from-yellow-500/20 to-orange-500/20">
                <CheckCircle className="w-6 h-6 text-orange-400" />
              </div>
            </div>
          </GlassCard>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <div
        >
          <GlassCard className="p-6">
            <h3 className="text-lg font-semibold mb-4">Pod Status Distribution</h3>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={podStatusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {podStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex justify-center gap-4 mt-4">
              {podStatusData.map((item) => (
                <div key={item.name} className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-sm">{item.name}: {item.value}</span>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>

        <div
        >
          <GlassCard className="p-6">
            <h3 className="text-lg font-semibold mb-4">Resource Usage</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={resourceData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                <XAxis dataKey="name" stroke="rgba(255,255,255,0.5)" />
                <YAxis stroke="rgba(255,255,255,0.5)" />
                <Tooltip />
                <Bar dataKey="used" fill="#8b5cf6" radius={[8, 8, 0, 0]} />
                <Bar dataKey="total" fill="rgba(139, 92, 246, 0.3)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </GlassCard>
        </div>

        <div
        >
          <GlassCard className="p-6">
            <h3 className="text-lg font-semibold mb-4">Node Status</h3>
            <div className="space-y-3">
              {clusterInfo?.nodes?.map((node: any, index: number) => (
                <div key={index} className="flex items-center justify-between p-3 bg-white/5 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full ${
                      node.status === 'Ready' ? 'bg-green-500' : 'bg-red-500'
                    }`} />
                    <span className="text-sm font-medium">{node.name}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">{node.version}</span>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      </div>

      {/* Time Series Chart */}
      <div
      >
        <GlassCard className="p-6">
          <h3 className="text-lg font-semibold mb-4">24 Hour Activity</h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={timeSeriesData}>
              <defs>
                <linearGradient id="colorPods" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorCpu" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorMemory" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
              <XAxis dataKey="time" stroke="rgba(255,255,255,0.5)" />
              <YAxis stroke="rgba(255,255,255,0.5)" />
              <Tooltip />
              <Legend />
              <Area type="monotone" dataKey="pods" stroke="#8b5cf6" fillOpacity={1} fill="url(#colorPods)" />
              <Area type="monotone" dataKey="cpu" stroke="#10b981" fillOpacity={1} fill="url(#colorCpu)" />
              <Area type="monotone" dataKey="memory" stroke="#f59e0b" fillOpacity={1} fill="url(#colorMemory)" />
            </AreaChart>
          </ResponsiveContainer>
        </GlassCard>
      </div>
    </div>
  )
}