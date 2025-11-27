import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileJson, Search, RefreshCw, ChevronDown, Box, Eye, X, Copy, Check } from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import * as Select from '@radix-ui/react-select'
import * as Dialog from '@radix-ui/react-dialog'
import { api } from '@/services/api'
import type { NamespaceInfo, ConfigMapInfo, ConfigMapDetail } from '@/types/api'
import toast from 'react-hot-toast'

export function ConfigMapsPage() {
  const [selectedNamespace, setSelectedNamespace] = useState(() => {
    return localStorage.getItem('selectedNamespace') || 'default'
  })
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedConfigMap, setSelectedConfigMap] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const { data: namespaces } = useQuery({
    queryKey: ['namespaces'],
    queryFn: api.kubernetes.getNamespaces
  })

  const { data: configmaps, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['configmaps', selectedNamespace],
    queryFn: () => api.kubernetes.getConfigMaps(selectedNamespace),
    refetchInterval: 30000
  })

  const { data: configMapDetail, isLoading: isLoadingDetail } = useQuery({
    queryKey: ['configmap-detail', selectedNamespace, selectedConfigMap],
    queryFn: () => api.kubernetes.getConfigMapDetail(selectedConfigMap!, selectedNamespace),
    enabled: !!selectedConfigMap
  })

  const filteredConfigMaps = configmaps?.filter((cm: ConfigMapInfo) =>
    cm.name.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const copyToClipboard = async (key: string, value: string) => {
    await navigator.clipboard.writeText(value)
    setCopiedKey(key)
    toast.success('Copied to clipboard')
    setTimeout(() => setCopiedKey(null), 2000)
  }

  return (
    <div className="min-h-screen p-6">
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-gradient mb-2">ConfigMaps</h1>
        <p className="text-muted-foreground">View and manage configuration data</p>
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
                placeholder="Search configmaps..."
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

      {/* ConfigMaps Table */}
      <GlassCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/10">
                <th className="text-left p-4 text-sm font-medium text-muted-foreground">Name</th>
                <th className="text-left p-4 text-sm font-medium text-muted-foreground">Data Keys</th>
                <th className="text-left p-4 text-sm font-medium text-muted-foreground">Keys Count</th>
                <th className="text-left p-4 text-sm font-medium text-muted-foreground">Age</th>
                <th className="text-left p-4 text-sm font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="text-center p-8">
                    <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto" />
                  </td>
                </tr>
              ) : filteredConfigMaps?.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center p-8 text-muted-foreground">
                    No configmaps found
                  </td>
                </tr>
              ) : (
                filteredConfigMaps?.map((cm: ConfigMapInfo) => (
                  <tr
                    key={cm.name}
                    className="border-b border-white/5 hover:bg-white/5 transition-colors"
                  >
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-gradient-to-br from-green-500/20 to-emerald-500/20">
                          <FileJson className="w-4 h-4 text-emerald-400" />
                        </div>
                        <span className="font-medium">{cm.name}</span>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1 max-w-md">
                        {cm.data_keys.slice(0, 3).map((key) => (
                          <span
                            key={key}
                            className="px-2 py-0.5 bg-white/5 rounded text-xs font-mono"
                          >
                            {key}
                          </span>
                        ))}
                        {cm.data_keys.length > 3 && (
                          <span className="px-2 py-0.5 bg-white/10 rounded text-xs">
                            +{cm.data_keys.length - 3} more
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="px-2 py-1 bg-blue-500/20 text-blue-400 rounded text-sm">
                        {cm.data_count}
                      </span>
                    </td>
                    <td className="p-4 text-sm text-muted-foreground">
                      {new Date(cm.age).toLocaleDateString()}
                    </td>
                    <td className="p-4">
                      <button
                        onClick={() => setSelectedConfigMap(cm.name)}
                        className="p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
                        title="View Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* ConfigMap Detail Dialog */}
      <Dialog.Root open={!!selectedConfigMap} onOpenChange={(open) => !open && setSelectedConfigMap(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50" />
          <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-3xl max-h-[80vh] z-50">
            <GlassCard className="p-6 flex flex-col max-h-[80vh]">
              <div className="flex items-center justify-between mb-4 flex-shrink-0">
                <Dialog.Title className="text-xl font-bold flex items-center gap-3">
                  <FileJson className="w-6 h-6 text-emerald-400" />
                  {selectedConfigMap}
                </Dialog.Title>
                <Dialog.Close asChild>
                  <button className="p-2 hover:bg-white/10 rounded-lg transition-colors">
                    <X className="w-5 h-5" />
                  </button>
                </Dialog.Close>
              </div>

              <div className="flex-1 overflow-y-auto custom-scrollbar">
                {isLoadingDetail ? (
                  <div className="flex justify-center py-12">
                    <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" />
                  </div>
                ) : configMapDetail ? (
                  <div className="space-y-4">
                    {Object.entries(configMapDetail.data).map(([key, value]) => (
                      <div key={key} className="bg-white/5 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium text-primary">{key}</span>
                          <button
                            onClick={() => copyToClipboard(key, value)}
                            className="p-1 hover:bg-white/10 rounded transition-colors"
                            title="Copy value"
                          >
                            {copiedKey === key ? (
                              <Check className="w-4 h-4 text-green-400" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                        <pre className="text-sm font-mono whitespace-pre-wrap bg-black/20 rounded p-3 max-h-60 overflow-y-auto">
                          {value}
                        </pre>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 text-muted-foreground">
                    No data available
                  </div>
                )}
              </div>
            </GlassCard>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
