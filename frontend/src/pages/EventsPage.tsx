import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Activity, Search, RefreshCw, ChevronDown, Box, AlertTriangle, Info, Clock } from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import * as Select from '@radix-ui/react-select'
import { api } from '@/services/api'
import type { NamespaceInfo, EventInfo } from '@/types/api'
import { formatDistanceToNow } from 'date-fns'

export function EventsPage() {
  const [selectedNamespace, setSelectedNamespace] = useState(() => {
    return localStorage.getItem('selectedNamespace') || 'default'
  })
  const [searchTerm, setSearchTerm] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | 'Normal' | 'Warning'>('all')

  const { data: namespaces } = useQuery({
    queryKey: ['namespaces'],
    queryFn: api.kubernetes.getNamespaces
  })

  const { data: events, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['events', selectedNamespace],
    queryFn: () => api.kubernetes.getEvents(selectedNamespace),
    refetchInterval: 10000
  })

  const filteredEvents = events?.filter((event: EventInfo) => {
    const matchesSearch = event.message.toLowerCase().includes(searchTerm.toLowerCase()) ||
      event.reason.toLowerCase().includes(searchTerm.toLowerCase()) ||
      event.involved_object.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesType = typeFilter === 'all' || event.type === typeFilter
    return matchesSearch && matchesType
  })

  const warningCount = events?.filter((e: EventInfo) => e.type === 'Warning').length || 0
  const normalCount = events?.filter((e: EventInfo) => e.type === 'Normal').length || 0

  return (
    <div className="min-h-screen p-6">
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-gradient mb-2">Events</h1>
        <p className="text-muted-foreground">Monitor cluster and workload events</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <GlassCard className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total Events</p>
              <p className="text-2xl font-bold">{events?.length || 0}</p>
            </div>
            <Activity className="w-8 h-8 text-blue-400" />
          </div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Warnings</p>
              <p className="text-2xl font-bold text-yellow-400">{warningCount}</p>
            </div>
            <AlertTriangle className="w-8 h-8 text-yellow-400" />
          </div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Normal</p>
              <p className="text-2xl font-bold text-green-400">{normalCount}</p>
            </div>
            <Info className="w-8 h-8 text-green-400" />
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

            {/* Type Filter */}
            <div className="flex gap-2">
              <button
                onClick={() => setTypeFilter('all')}
                className={`px-4 py-2 rounded-lg transition-colors ${
                  typeFilter === 'all'
                    ? 'bg-primary/20 text-primary border border-primary/30'
                    : 'bg-white/5 hover:bg-white/10'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setTypeFilter('Warning')}
                className={`px-4 py-2 rounded-lg transition-colors ${
                  typeFilter === 'Warning'
                    ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
                    : 'bg-white/5 hover:bg-white/10'
                }`}
              >
                Warnings
              </button>
              <button
                onClick={() => setTypeFilter('Normal')}
                className={`px-4 py-2 rounded-lg transition-colors ${
                  typeFilter === 'Normal'
                    ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                    : 'bg-white/5 hover:bg-white/10'
                }`}
              >
                Normal
              </button>
            </div>

            {/* Search */}
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search events..."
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

      {/* Events List */}
      <GlassCard className="overflow-hidden">
        <div className="divide-y divide-white/5">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" />
            </div>
          ) : filteredEvents?.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No events found
            </div>
          ) : (
            filteredEvents?.map((event: EventInfo) => (
              <div
                key={event.name}
                className="p-4 hover:bg-white/5 transition-colors"
              >
                <div className="flex items-start gap-4">
                  {/* Icon */}
                  <div className={`p-2 rounded-lg ${
                    event.type === 'Warning'
                      ? 'bg-yellow-500/20'
                      : 'bg-green-500/20'
                  }`}>
                    {event.type === 'Warning' ? (
                      <AlertTriangle className="w-5 h-5 text-yellow-400" />
                    ) : (
                      <Info className="w-5 h-5 text-green-400" />
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                        event.type === 'Warning'
                          ? 'bg-yellow-500/20 text-yellow-400'
                          : 'bg-green-500/20 text-green-400'
                      }`}>
                        {event.reason}
                      </span>
                      <span className="text-sm text-muted-foreground font-mono">
                        {event.involved_object}
                      </span>
                      {event.count > 1 && (
                        <span className="px-2 py-0.5 bg-blue-500/20 text-blue-400 rounded text-xs">
                          x{event.count}
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-gray-300 mb-2">
                      {event.message}
                    </p>

                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      <span>
                        {event.last_timestamp
                          ? formatDistanceToNow(new Date(event.last_timestamp), { addSuffix: true })
                          : 'Unknown'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </GlassCard>
    </div>
  )
}
