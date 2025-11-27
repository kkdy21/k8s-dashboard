import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Network, Search, RefreshCw, ExternalLink, ChevronDown, Box } from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import * as Select from '@radix-ui/react-select'
import { api } from '@/services/api'
import type { NamespaceInfo, ServiceInfo } from '@/types/api'

export function ServicesPage() {
  const [selectedNamespace, setSelectedNamespace] = useState(() => {
    return localStorage.getItem('selectedNamespace') || 'default'
  })
  const [searchTerm, setSearchTerm] = useState('')

  const { data: namespaces } = useQuery({
    queryKey: ['namespaces'],
    queryFn: api.kubernetes.getNamespaces
  })

  const { data: services, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['services', selectedNamespace],
    queryFn: () => api.kubernetes.getServices(selectedNamespace),
    refetchInterval: 30000
  })

  const filteredServices = services?.filter((svc: ServiceInfo) =>
    svc.name.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'LoadBalancer': return 'bg-green-500/20 text-green-400 border-green-500/30'
      case 'NodePort': return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
      case 'ClusterIP': return 'bg-purple-500/20 text-purple-400 border-purple-500/30'
      case 'ExternalName': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
      default: return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
    }
  }

  return (
    <div className="min-h-screen p-6">
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-gradient mb-2">Services</h1>
        <p className="text-muted-foreground">Manage Kubernetes services and networking</p>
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
                placeholder="Search services..."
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

      {/* Services Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {isLoading ? (
          <div className="col-span-full flex justify-center py-12">
            <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" />
          </div>
        ) : filteredServices?.length === 0 ? (
          <div className="col-span-full text-center py-12 text-muted-foreground">
            No services found
          </div>
        ) : (
          filteredServices?.map((service: ServiceInfo) => (
            <GlassCard key={service.name} className="p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500/20 to-cyan-500/20">
                    <Network className="w-5 h-5 text-cyan-400" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">{service.name}</h3>
                    <p className="text-sm text-muted-foreground">{service.namespace}</p>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getTypeColor(service.type)}`}>
                  {service.type}
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Cluster IP</span>
                  <span className="font-mono">{service.cluster_ip}</span>
                </div>

                {service.external_ip && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">External IP</span>
                    <span className="font-mono flex items-center gap-1">
                      {service.external_ip}
                      <ExternalLink className="w-3 h-3 text-primary" />
                    </span>
                  </div>
                )}

                <div className="pt-2 border-t border-white/10">
                  <p className="text-sm text-muted-foreground mb-2">Ports</p>
                  <div className="flex flex-wrap gap-2">
                    {service.ports.map((port, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-1 bg-white/5 rounded text-xs font-mono"
                      >
                        {port.name ? `${port.name}: ` : ''}{port.port}
                        {port.nodePort ? `:${port.nodePort}` : ''}/{port.protocol}
                      </span>
                    ))}
                  </div>
                </div>

                {Object.keys(service.selector).length > 0 && (
                  <div className="pt-2 border-t border-white/10">
                    <p className="text-sm text-muted-foreground mb-2">Selector</p>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(service.selector).map(([key, value]) => (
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

                <div className="pt-2 text-xs text-muted-foreground">
                  Created: {new Date(service.age).toLocaleDateString()}
                </div>
              </div>
            </GlassCard>
          ))
        )}
      </div>
    </div>
  )
}
