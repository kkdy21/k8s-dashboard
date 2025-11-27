import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Server,
  Search,
  RefreshCw,
  Cpu,
  HardDrive,
  Box,
  CheckCircle,
  XCircle,
  AlertCircle,
  ChevronDown,
  ChevronUp
} from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import { api } from '@/services/api'
import type { NodeInfo } from '@/types/api'

export function NodesPage() {
  const [searchTerm, setSearchTerm] = useState('')
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set())

  const { data: nodes, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['nodes'],
    queryFn: api.kubernetes.getNodes,
    refetchInterval: 30000
  })

  const filteredNodes = nodes?.filter((node: NodeInfo) =>
    node.name.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const toggleExpand = (nodeName: string) => {
    const newExpanded = new Set(expandedNodes)
    if (newExpanded.has(nodeName)) {
      newExpanded.delete(nodeName)
    } else {
      newExpanded.add(nodeName)
    }
    setExpandedNodes(newExpanded)
  }

  const readyNodes = nodes?.filter((n: NodeInfo) => n.status === 'Ready').length || 0
  const totalNodes = nodes?.length || 0

  const parseMemory = (memory: string): string => {
    const match = memory.match(/^(\d+)(\w+)?$/)
    if (!match) return memory

    const value = parseInt(match[1])
    const unit = match[2] || ''

    if (unit === 'Ki') {
      return `${(value / 1024 / 1024).toFixed(1)} GB`
    } else if (unit === 'Mi') {
      return `${(value / 1024).toFixed(1)} GB`
    } else if (unit === 'Gi') {
      return `${value} GB`
    }
    return memory
  }

  return (
    <div className="min-h-screen p-6">
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-gradient mb-2">Nodes</h1>
        <p className="text-muted-foreground">Monitor cluster node health and resources</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <GlassCard className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total Nodes</p>
              <p className="text-2xl font-bold">{totalNodes}</p>
            </div>
            <Server className="w-8 h-8 text-blue-400" />
          </div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Ready</p>
              <p className="text-2xl font-bold text-green-400">{readyNodes}</p>
            </div>
            <CheckCircle className="w-8 h-8 text-green-400" />
          </div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Not Ready</p>
              <p className="text-2xl font-bold text-red-400">{totalNodes - readyNodes}</p>
            </div>
            <XCircle className="w-8 h-8 text-red-400" />
          </div>
        </GlassCard>
      </div>

      {/* Controls */}
      <div className="mb-6">
        <GlassCard className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Search */}
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search nodes..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:border-primary/50 focus:bg-white/10 transition-all"
              />
            </div>

            {/* Refresh Button */}
            <button
              onClick={() => refetch()}
              className="p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
              title="Refresh"
            >
              <RefreshCw className={`w-5 h-5 ${isFetching ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </GlassCard>
      </div>

      {/* Nodes List */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" />
          </div>
        ) : filteredNodes?.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            No nodes found
          </div>
        ) : (
          filteredNodes?.map((node: NodeInfo) => (
            <GlassCard key={node.name} className="overflow-hidden">
              {/* Node Header */}
              <div
                className="p-4 cursor-pointer hover:bg-white/5 transition-colors"
                onClick={() => toggleExpand(node.name)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`p-3 rounded-xl ${
                      node.status === 'Ready'
                        ? 'bg-gradient-to-br from-green-500/20 to-emerald-500/20'
                        : 'bg-gradient-to-br from-red-500/20 to-orange-500/20'
                    }`}>
                      <Server className={`w-6 h-6 ${
                        node.status === 'Ready' ? 'text-emerald-400' : 'text-red-400'
                      }`} />
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg">{node.name}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`px-2 py-0.5 rounded text-xs ${
                          node.status === 'Ready'
                            ? 'bg-green-500/20 text-green-400'
                            : 'bg-red-500/20 text-red-400'
                        }`}>
                          {node.status}
                        </span>
                        {node.roles.map((role) => (
                          <span
                            key={role}
                            className="px-2 py-0.5 bg-blue-500/20 text-blue-400 rounded text-xs"
                          >
                            {role}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    {/* Resource Overview */}
                    <div className="hidden md:flex items-center gap-6">
                      <div className="text-center">
                        <div className="flex items-center gap-2 text-sm">
                          <Cpu className="w-4 h-4 text-blue-400" />
                          <span>{node.capacity.cpu} cores</span>
                        </div>
                      </div>
                      <div className="text-center">
                        <div className="flex items-center gap-2 text-sm">
                          <HardDrive className="w-4 h-4 text-purple-400" />
                          <span>{parseMemory(node.capacity.memory)}</span>
                        </div>
                      </div>
                      <div className="text-center">
                        <div className="flex items-center gap-2 text-sm">
                          <Box className="w-4 h-4 text-green-400" />
                          <span>{node.capacity.pods} pods</span>
                        </div>
                      </div>
                    </div>

                    {expandedNodes.has(node.name) ? (
                      <ChevronUp className="w-5 h-5 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-muted-foreground" />
                    )}
                  </div>
                </div>
              </div>

              {/* Expanded Content */}
              {expandedNodes.has(node.name) && (
                <div className="px-4 pb-4 border-t border-white/10">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
                    {/* System Info */}
                    <div className="bg-white/5 rounded-lg p-4">
                      <h4 className="font-medium mb-3">System Information</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">OS</span>
                          <span className="font-mono text-xs">{node.os}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Kernel</span>
                          <span className="font-mono text-xs">{node.kernel}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Container Runtime</span>
                          <span className="font-mono text-xs">{node.container_runtime}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Architecture</span>
                          <span>{node.architecture}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Kubelet Version</span>
                          <span>{node.version}</span>
                        </div>
                      </div>
                    </div>

                    {/* Network */}
                    <div className="bg-white/5 rounded-lg p-4">
                      <h4 className="font-medium mb-3">Network</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Internal IP</span>
                          <span className="font-mono">{node.internal_ip || 'N/A'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">External IP</span>
                          <span className="font-mono">{node.external_ip || 'N/A'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Resources */}
                    <div className="bg-white/5 rounded-lg p-4">
                      <h4 className="font-medium mb-3">Resources</h4>
                      <div className="space-y-3">
                        <div>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-muted-foreground">CPU</span>
                            <span>{node.allocatable.cpu} / {node.capacity.cpu}</span>
                          </div>
                          <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-500 rounded-full"
                              style={{
                                width: `${(parseInt(node.allocatable.cpu) / parseInt(node.capacity.cpu)) * 100}%`
                              }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-muted-foreground">Memory</span>
                            <span>{parseMemory(node.allocatable.memory)} / {parseMemory(node.capacity.memory)}</span>
                          </div>
                          <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-purple-500 rounded-full"
                              style={{ width: '85%' }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-muted-foreground">Pods</span>
                            <span>{node.allocatable.pods} / {node.capacity.pods}</span>
                          </div>
                          <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-green-500 rounded-full"
                              style={{
                                width: `${(parseInt(node.allocatable.pods) / parseInt(node.capacity.pods)) * 100}%`
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Conditions */}
                  <div className="mt-4">
                    <h4 className="font-medium mb-3">Conditions</h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {node.conditions.map((condition) => (
                        <div
                          key={condition.type}
                          className={`p-3 rounded-lg ${
                            condition.status === 'True' && condition.type === 'Ready'
                              ? 'bg-green-500/10 border border-green-500/30'
                              : condition.status === 'False' && condition.type !== 'Ready'
                              ? 'bg-green-500/10 border border-green-500/30'
                              : condition.status === 'True' && condition.type !== 'Ready'
                              ? 'bg-red-500/10 border border-red-500/30'
                              : 'bg-white/5 border border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-1">
                            {(condition.status === 'True' && condition.type === 'Ready') ||
                             (condition.status === 'False' && condition.type !== 'Ready') ? (
                              <CheckCircle className="w-4 h-4 text-green-400" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-yellow-400" />
                            )}
                            <span className="text-sm font-medium">{condition.type}</span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {condition.reason || condition.status}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 text-xs text-muted-foreground">
                    Created: {new Date(node.age).toLocaleDateString()}
                  </div>
                </div>
              )}
            </GlassCard>
          ))
        )}
      </div>
    </div>
  )
}
