import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Layers,
  Search,
  RefreshCw,
  ChevronDown,
  Box,
  Play,
  Pause,
  RotateCcw,
  Scale,
  Image,
  Loader2
} from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import * as Select from '@radix-ui/react-select'
import * as Dialog from '@radix-ui/react-dialog'
import { api } from '@/services/api'
import type { NamespaceInfo, DeploymentInfo } from '@/types/api'
import toast from 'react-hot-toast'

export function DeploymentsPage() {
  const queryClient = useQueryClient()
  const [selectedNamespace, setSelectedNamespace] = useState(() => {
    return localStorage.getItem('selectedNamespace') || 'default'
  })
  const [searchTerm, setSearchTerm] = useState('')
  const [scaleDialog, setScaleDialog] = useState<{ open: boolean; deployment: DeploymentInfo | null }>({
    open: false,
    deployment: null
  })
  const [newReplicas, setNewReplicas] = useState(0)

  const { data: namespaces } = useQuery({
    queryKey: ['namespaces'],
    queryFn: api.kubernetes.getNamespaces
  })

  const { data: deployments, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['deployments', selectedNamespace],
    queryFn: () => api.kubernetes.getDeployments(selectedNamespace),
    refetchInterval: 10000
  })

  const scaleMutation = useMutation({
    mutationFn: ({ deployment, replicas }: { deployment: string; replicas: number }) =>
      api.kubernetes.scaleDeployment(selectedNamespace, deployment, replicas),
    onSuccess: () => {
      toast.success('Deployment scaled successfully')
      queryClient.invalidateQueries({ queryKey: ['deployments', selectedNamespace] })
      setScaleDialog({ open: false, deployment: null })
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.detail || 'Failed to scale deployment')
    }
  })

  const restartMutation = useMutation({
    mutationFn: (deployment: string) =>
      api.kubernetes.restartDeployment(selectedNamespace, deployment),
    onSuccess: () => {
      toast.success('Deployment restart initiated')
      queryClient.invalidateQueries({ queryKey: ['deployments', selectedNamespace] })
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.detail || 'Failed to restart deployment')
    }
  })

  const filteredDeployments = deployments?.filter((dep: DeploymentInfo) =>
    dep.name.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const getHealthStatus = (dep: DeploymentInfo) => {
    if (dep.ready_replicas === dep.replicas && dep.replicas > 0) {
      return { label: 'Healthy', color: 'bg-green-500' }
    }
    if (dep.ready_replicas === 0 && dep.replicas > 0) {
      return { label: 'Unhealthy', color: 'bg-red-500' }
    }
    if (dep.replicas === 0) {
      return { label: 'Scaled Down', color: 'bg-gray-500' }
    }
    return { label: 'Progressing', color: 'bg-yellow-500' }
  }

  const openScaleDialog = (dep: DeploymentInfo) => {
    setNewReplicas(dep.replicas)
    setScaleDialog({ open: true, deployment: dep })
  }

  return (
    <div className="min-h-screen p-6">
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-gradient mb-2">Deployments</h1>
        <p className="text-muted-foreground">Manage application deployments and scaling</p>
      </div>

      {/* Controls */}
      <div className="mb-6">
        <GlassCard className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Namespace Selector */}
            <Select.Root value={selectedNamespace} onValueChange={(value) => {
              setSelectedNamespace(value)
              localStorage.setItem('selectedNamespace', value)
            }}>
              <Select.Trigger className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 transition-colors text-gray-300">
                <Box className="w-4 h-4" />
                <Select.Value />
                <Select.Icon>
                  <ChevronDown className="w-4 h-4" />
                </Select.Icon>
              </Select.Trigger>
              <Select.Portal>
                <Select.Content
                  className="bg-black/90 backdrop-blur-xl border border-white/20 rounded-lg p-2 z-[9999] overflow-hidden shadow-xl"
                  position="popper"
                  sideOffset={5}
                >
                  <Select.Viewport className="max-h-60 overflow-y-auto">
                    {namespaces?.map((ns: NamespaceInfo) => (
                      <Select.Item
                        key={ns.name}
                        value={ns.name}
                        className="px-3 py-2 rounded-md hover:bg-white/10 cursor-pointer outline-none text-white data-[highlighted]:bg-white/10"
                      >
                        <Select.ItemText>{ns.name}</Select.ItemText>
                      </Select.Item>
                    ))}
                  </Select.Viewport>
                </Select.Content>
              </Select.Portal>
            </Select.Root>

            {/* Search */}
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search deployments..."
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

      {/* Deployments Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
        {isLoading ? (
          <div className="col-span-full flex justify-center py-12">
            <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" />
          </div>
        ) : filteredDeployments?.length === 0 ? (
          <div className="col-span-full text-center py-12 text-muted-foreground">
            No deployments found
          </div>
        ) : (
          filteredDeployments?.map((deployment: DeploymentInfo) => {
            const health = getHealthStatus(deployment)
            return (
              <GlassCard key={deployment.name} className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500/20 to-pink-500/20">
                      <Layers className="w-5 h-5 text-pink-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg">{deployment.name}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <div className={`w-2 h-2 rounded-full ${health.color}`} />
                        <span className="text-xs text-muted-foreground">{health.label}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Replica Stats */}
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div className="bg-white/5 rounded-lg p-3 text-center">
                    <div className="text-2xl font-bold">{deployment.ready_replicas}/{deployment.replicas}</div>
                    <div className="text-xs text-muted-foreground">Ready</div>
                  </div>
                  <div className="bg-white/5 rounded-lg p-3 text-center">
                    <div className="text-2xl font-bold">{deployment.available_replicas}</div>
                    <div className="text-xs text-muted-foreground">Available</div>
                  </div>
                </div>

                {/* Images */}
                <div className="mb-4">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                    <Image className="w-4 h-4" />
                    <span>Images</span>
                  </div>
                  <div className="space-y-1">
                    {deployment.images.map((image, idx) => (
                      <div
                        key={idx}
                        className="px-2 py-1 bg-white/5 rounded text-xs font-mono truncate"
                        title={image}
                      >
                        {image}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Strategy Badge */}
                <div className="mb-4">
                  <span className="px-2 py-1 bg-blue-500/20 text-blue-400 text-xs rounded border border-blue-500/30">
                    {deployment.strategy}
                  </span>
                </div>

                {/* Actions */}
                <div className="flex gap-2 pt-4 border-t border-white/10">
                  <button
                    onClick={() => openScaleDialog(deployment)}
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-white/5 hover:bg-white/10 rounded-lg transition-colors text-sm"
                    title="Scale"
                  >
                    <Scale className="w-4 h-4" />
                    Scale
                  </button>
                  <button
                    onClick={() => restartMutation.mutate(deployment.name)}
                    disabled={restartMutation.isPending}
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-white/5 hover:bg-white/10 rounded-lg transition-colors text-sm disabled:opacity-50"
                    title="Restart"
                  >
                    {restartMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RotateCcw className="w-4 h-4" />
                    )}
                    Restart
                  </button>
                </div>

                <div className="pt-2 text-xs text-muted-foreground">
                  Created: {new Date(deployment.age).toLocaleDateString()}
                </div>
              </GlassCard>
            )
          })
        )}
      </div>

      {/* Scale Dialog */}
      <Dialog.Root open={scaleDialog.open} onOpenChange={(open) => setScaleDialog({ ...scaleDialog, open })}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50" />
          <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md z-50">
            <GlassCard className="p-6">
              <Dialog.Title className="text-xl font-bold mb-4">
                Scale Deployment
              </Dialog.Title>
              <Dialog.Description className="text-muted-foreground mb-6">
                Scale {scaleDialog.deployment?.name} to desired replicas
              </Dialog.Description>

              <div className="mb-6">
                <label className="block text-sm font-medium mb-2">Replicas</label>
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => setNewReplicas(Math.max(0, newReplicas - 1))}
                    className="p-2 bg-white/10 hover:bg-white/20 rounded-lg"
                  >
                    <Pause className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    value={newReplicas}
                    onChange={(e) => setNewReplicas(Math.max(0, Math.min(100, parseInt(e.target.value) || 0)))}
                    className="flex-1 px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-center text-2xl font-bold"
                    min={0}
                    max={100}
                  />
                  <button
                    onClick={() => setNewReplicas(Math.min(100, newReplicas + 1))}
                    className="p-2 bg-white/10 hover:bg-white/20 rounded-lg"
                  >
                    <Play className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-muted-foreground mt-2 text-center">
                  Current: {scaleDialog.deployment?.replicas} replicas
                </p>
              </div>

              <div className="flex gap-3">
                <Dialog.Close asChild>
                  <button className="flex-1 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg transition-colors">
                    Cancel
                  </button>
                </Dialog.Close>
                <button
                  onClick={() => {
                    if (scaleDialog.deployment) {
                      scaleMutation.mutate({
                        deployment: scaleDialog.deployment.name,
                        replicas: newReplicas
                      })
                    }
                  }}
                  disabled={scaleMutation.isPending}
                  className="flex-1 px-4 py-2 bg-primary/20 hover:bg-primary/30 text-primary rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {scaleMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                  Scale
                </button>
              </div>
            </GlassCard>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
