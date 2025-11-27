import { useQuery } from '@tanstack/react-query'
import * as Dialog from '@radix-ui/react-dialog'
import {
  X,
  Box,
  Server,
  Tag,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Terminal,
  RefreshCw,
  Copy,
  Check
} from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import { api } from '@/services/api'
import type { PodDetail, ContainerStatus } from '@/types/api'
import { useState } from 'react'
import toast from 'react-hot-toast'

interface PodDetailModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  podName: string | null
  namespace: string
  onViewLogs?: (podName: string, namespace: string) => void
}

export function PodDetailModal({
  open,
  onOpenChange,
  podName,
  namespace,
  onViewLogs
}: PodDetailModalProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null)

  const { data: podDetail, isLoading, refetch } = useQuery({
    queryKey: ['pod-detail', namespace, podName],
    queryFn: () => api.kubernetes.getPodDetail(podName!, namespace),
    enabled: !!podName && open
  })

  const copyToClipboard = async (field: string, value: string) => {
    await navigator.clipboard.writeText(value)
    setCopiedField(field)
    toast.success('Copied to clipboard')
    setTimeout(() => setCopiedField(null), 2000)
  }

  const getContainerStateColor = (state: string) => {
    switch (state.toLowerCase()) {
      case 'running':
        return 'bg-green-500/20 text-green-400 border-green-500/30'
      case 'waiting':
        return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
      case 'terminated':
        return 'bg-red-500/20 text-red-400 border-red-500/30'
      default:
        return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status.toLowerCase()) {
      case 'running':
        return <CheckCircle className="w-5 h-5 text-green-400" />
      case 'pending':
        return <AlertCircle className="w-5 h-5 text-yellow-400" />
      case 'failed':
        return <XCircle className="w-5 h-5 text-red-400" />
      default:
        return <AlertCircle className="w-5 h-5 text-gray-400" />
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-4xl max-h-[85vh] z-50 overflow-hidden">
          <GlassCard className="p-0 flex flex-col max-h-[85vh]">
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-white/10 flex-shrink-0">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20">
                  <Box className="w-6 h-6 text-cyan-400" />
                </div>
                <div>
                  <Dialog.Title className="text-xl font-bold">
                    {podName}
                  </Dialog.Title>
                  <Dialog.Description className="text-sm text-muted-foreground">
                    {namespace}
                  </Dialog.Description>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => refetch()}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                  title="Refresh"
                >
                  <RefreshCw className="w-5 h-5" />
                </button>
                {onViewLogs && podName && (
                  <button
                    onClick={() => onViewLogs(podName, namespace)}
                    className="flex items-center gap-2 px-3 py-2 bg-primary/20 hover:bg-primary/30 rounded-lg transition-colors text-primary"
                  >
                    <Terminal className="w-4 h-4" />
                    View Logs
                  </button>
                )}
                <Dialog.Close asChild>
                  <button className="p-2 hover:bg-white/10 rounded-lg transition-colors">
                    <X className="w-5 h-5" />
                  </button>
                </Dialog.Close>
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
              {isLoading ? (
                <div className="flex justify-center py-12">
                  <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" />
                </div>
              ) : podDetail ? (
                <div className="space-y-6">
                  {/* Status Overview */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-white/5 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-2">
                        {getStatusIcon(podDetail.status)}
                        <span className="text-sm text-muted-foreground">Status</span>
                      </div>
                      <p className="font-medium">{podDetail.status}</p>
                    </div>
                    <div className="bg-white/5 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Server className="w-5 h-5 text-blue-400" />
                        <span className="text-sm text-muted-foreground">Node</span>
                      </div>
                      <p className="font-medium text-sm truncate">{podDetail.node_name || 'N/A'}</p>
                    </div>
                    <div className="bg-white/5 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Tag className="w-5 h-5 text-purple-400" />
                        <span className="text-sm text-muted-foreground">QoS Class</span>
                      </div>
                      <p className="font-medium">{podDetail.qos_class}</p>
                    </div>
                    <div className="bg-white/5 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Clock className="w-5 h-5 text-green-400" />
                        <span className="text-sm text-muted-foreground">Age</span>
                      </div>
                      <p className="font-medium">{new Date(podDetail.age).toLocaleDateString()}</p>
                    </div>
                  </div>

                  {/* Network Info */}
                  <div className="bg-white/5 rounded-lg p-4">
                    <h3 className="font-medium mb-3">Network</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Pod IP</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono">{podDetail.pod_ip || 'N/A'}</span>
                          {podDetail.pod_ip && (
                            <button
                              onClick={() => copyToClipboard('pod_ip', podDetail.pod_ip!)}
                              className="p-1 hover:bg-white/10 rounded"
                            >
                              {copiedField === 'pod_ip' ? (
                                <Check className="w-4 h-4 text-green-400" />
                              ) : (
                                <Copy className="w-4 h-4" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Host IP</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono">{podDetail.host_ip || 'N/A'}</span>
                          {podDetail.host_ip && (
                            <button
                              onClick={() => copyToClipboard('host_ip', podDetail.host_ip!)}
                              className="p-1 hover:bg-white/10 rounded"
                            >
                              {copiedField === 'host_ip' ? (
                                <Check className="w-4 h-4 text-green-400" />
                              ) : (
                                <Copy className="w-4 h-4" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Containers */}
                  <div>
                    <h3 className="font-medium mb-3">Containers ({podDetail.containers.length})</h3>
                    <div className="space-y-3">
                      {podDetail.containers.map((container: ContainerStatus) => (
                        <div key={container.name} className="bg-white/5 rounded-lg p-4">
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-3">
                              <div className={`w-3 h-3 rounded-full ${
                                container.ready ? 'bg-green-500' : 'bg-red-500'
                              }`} />
                              <span className="font-medium">{container.name}</span>
                            </div>
                            <span className={`px-2 py-0.5 rounded text-xs border ${getContainerStateColor(container.state)}`}>
                              {container.state}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                            <div>
                              <span className="text-muted-foreground">Image:</span>
                              <p className="font-mono text-xs mt-1 truncate" title={container.image}>
                                {container.image}
                              </p>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Restarts:</span>
                              <span className={container.restart_count > 0 ? 'text-yellow-400' : ''}>
                                {container.restart_count}
                              </span>
                            </div>
                            {container.started_at && (
                              <div className="flex justify-between">
                                <span className="text-muted-foreground">Started:</span>
                                <span>{new Date(container.started_at).toLocaleString()}</span>
                              </div>
                            )}
                            {container.state_reason && (
                              <div className="flex justify-between">
                                <span className="text-muted-foreground">Reason:</span>
                                <span className="text-yellow-400">{container.state_reason}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Labels */}
                  {Object.keys(podDetail.labels).length > 0 && (
                    <div>
                      <h3 className="font-medium mb-3">Labels</h3>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(podDetail.labels).map(([key, value]) => (
                          <span
                            key={key}
                            className="px-2 py-1 bg-primary/10 border border-primary/20 rounded text-xs"
                          >
                            {key}={value}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Annotations */}
                  {Object.keys(podDetail.annotations).length > 0 && (
                    <div>
                      <h3 className="font-medium mb-3">Annotations</h3>
                      <div className="bg-white/5 rounded-lg p-4 max-h-40 overflow-y-auto custom-scrollbar">
                        <div className="space-y-2">
                          {Object.entries(podDetail.annotations).map(([key, value]) => (
                            <div key={key} className="text-sm">
                              <span className="text-muted-foreground">{key}:</span>
                              <p className="font-mono text-xs mt-1 break-all">{value}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Conditions */}
                  <div>
                    <h3 className="font-medium mb-3">Conditions</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {podDetail.conditions.map((condition: any) => (
                        <div
                          key={condition.type}
                          className={`p-3 rounded-lg ${
                            condition.status === 'True'
                              ? 'bg-green-500/10 border border-green-500/30'
                              : 'bg-white/5 border border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-1">
                            {condition.status === 'True' ? (
                              <CheckCircle className="w-4 h-4 text-green-400" />
                            ) : (
                              <XCircle className="w-4 h-4 text-red-400" />
                            )}
                            <span className="text-sm font-medium">{condition.type}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  No pod details available
                </div>
              )}
            </div>
          </GlassCard>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
