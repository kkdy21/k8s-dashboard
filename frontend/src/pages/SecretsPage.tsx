import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Lock, Search, RefreshCw, ChevronDown, Box, Key, ShieldAlert } from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import * as Select from '@radix-ui/react-select'
import { api } from '@/services/api'
import type { NamespaceInfo, SecretInfo } from '@/types/api'

export function SecretsPage() {
  const [selectedNamespace, setSelectedNamespace] = useState(() => {
    return localStorage.getItem('selectedNamespace') || 'default'
  })
  const [searchTerm, setSearchTerm] = useState('')

  const { data: namespaces } = useQuery({
    queryKey: ['namespaces'],
    queryFn: api.kubernetes.getNamespaces
  })

  const { data: secrets, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['secrets', selectedNamespace],
    queryFn: () => api.kubernetes.getSecrets(selectedNamespace),
    refetchInterval: 30000
  })

  const filteredSecrets = secrets?.filter((secret: SecretInfo) =>
    secret.name.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'kubernetes.io/service-account-token':
        return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
      case 'kubernetes.io/dockerconfigjson':
        return 'bg-purple-500/20 text-purple-400 border-purple-500/30'
      case 'kubernetes.io/tls':
        return 'bg-green-500/20 text-green-400 border-green-500/30'
      case 'Opaque':
        return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
      default:
        return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
    }
  }

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'kubernetes.io/service-account-token':
        return 'Service Account'
      case 'kubernetes.io/dockerconfigjson':
        return 'Docker Config'
      case 'kubernetes.io/tls':
        return 'TLS'
      case 'Opaque':
        return 'Opaque'
      default:
        return type.split('/').pop() || type
    }
  }

  return (
    <div className="min-h-screen p-6">
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-gradient mb-2">Secrets</h1>
        <p className="text-muted-foreground">View secret metadata (values are hidden for security)</p>
      </div>

      {/* Security Notice */}
      <div className="mb-6">
        <GlassCard className="p-4 border-yellow-500/30 bg-yellow-500/5">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-5 h-5 text-yellow-400" />
            <p className="text-sm text-yellow-200">
              For security reasons, secret values are not displayed. Only metadata and key names are shown.
            </p>
          </div>
        </GlassCard>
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
                placeholder="Search secrets..."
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

      {/* Secrets Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
        {isLoading ? (
          <div className="col-span-full flex justify-center py-12">
            <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" />
          </div>
        ) : filteredSecrets?.length === 0 ? (
          <div className="col-span-full text-center py-12 text-muted-foreground">
            No secrets found
          </div>
        ) : (
          filteredSecrets?.map((secret: SecretInfo) => (
            <GlassCard key={secret.name} className="p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-gradient-to-br from-red-500/20 to-orange-500/20">
                    <Lock className="w-5 h-5 text-orange-400" />
                  </div>
                  <div>
                    <h3 className="font-semibold">{secret.name}</h3>
                    <p className="text-sm text-muted-foreground">{secret.namespace}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getTypeColor(secret.type)}`}>
                    {getTypeLabel(secret.type)}
                  </span>
                </div>

                <div className="pt-2 border-t border-white/10">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                    <Key className="w-4 h-4" />
                    <span>Keys ({secret.data_count})</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {secret.data_keys.map((key) => (
                      <span
                        key={key}
                        className="px-2 py-1 bg-white/5 rounded text-xs font-mono"
                      >
                        {key}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-2 text-xs text-muted-foreground">
                  Created: {new Date(secret.age).toLocaleDateString()}
                </div>
              </div>
            </GlassCard>
          ))
        )}
      </div>
    </div>
  )
}
