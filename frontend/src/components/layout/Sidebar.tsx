import { useState, useEffect, useMemo, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Box, ChevronDown, ChevronRight, ChevronLeft, Loader2, Search, X, GripVertical } from 'lucide-react'
import { api } from '@/services/api'
import { cn } from '@/lib/utils'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { NamespaceInfo, PodInfo } from '@/types/api'

interface SidebarProps {
  selectedNamespace: string | null
  selectedPod: string | null
  selectedContainer: string | null
  onSelectNamespace: (namespace: string) => void
  onSelectPod: (pod: string, containers: string[]) => void
  onSelectContainer: (container: string) => void
  isCollapsed: boolean
  onToggleCollapse: () => void
}

export function Sidebar({
  selectedNamespace,
  selectedPod,
  selectedContainer,
  onSelectNamespace,
  onSelectPod,
  onSelectContainer,
  isCollapsed,
  onToggleCollapse,
}: SidebarProps) {
  const [expandedNamespace, setExpandedNamespace] = useState<string | null>(null)
  const [expandedPod, setExpandedPod] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [width, setWidth] = useState(256)
  const [isResizing, setIsResizing] = useState(false)
  const sidebarRef = useRef<HTMLDivElement>(null)

  // Fetch namespaces
  const { data: namespaces = [], isLoading: namespacesLoading } = useQuery<NamespaceInfo[]>({
    queryKey: ['namespaces'],
    queryFn: () => api.kubernetes.getNamespaces(),
    refetchInterval: 30000,
  })

  // Fetch pods for selected namespace
  const { data: pods = [], isLoading: podsLoading } = useQuery<PodInfo[]>({
    queryKey: ['pods', selectedNamespace],
    queryFn: () => api.kubernetes.getPods(selectedNamespace!),
    enabled: !!selectedNamespace,
    refetchInterval: 10000,
  })

  // Filter namespaces based on search
  const filteredNamespaces = useMemo(() => {
    if (!searchQuery.trim()) return namespaces
    const query = searchQuery.toLowerCase()
    return namespaces.filter(ns => ns.name.toLowerCase().includes(query))
  }, [namespaces, searchQuery])

  // Filter pods based on search
  const filteredPods = useMemo(() => {
    if (!searchQuery.trim()) return pods
    const query = searchQuery.toLowerCase()
    return pods.filter(pod => pod.name.toLowerCase().includes(query))
  }, [pods, searchQuery])

  // Resize handlers
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return
      const newWidth = e.clientX
      if (newWidth >= 200 && newWidth <= 500) {
        setWidth(newWidth)
      }
    }

    const handleMouseUp = () => {
      setIsResizing(false)
    }

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [isResizing])

  const handleNamespaceClick = (namespace: string) => {
    if (expandedNamespace === namespace) {
      // 다시 클릭하면 접기
      setExpandedNamespace(null)
    } else {
      setExpandedNamespace(namespace)
      onSelectNamespace(namespace)
    }
  }

  const handlePodClick = (pod: PodInfo) => {
    if (selectedPod === pod.name) {
      // 다시 클릭하면 접기
      setExpandedPod(expandedPod === pod.name ? null : pod.name)
    } else {
      setExpandedPod(pod.name)
      onSelectPod(pod.name, pod.containers)
      if (pod.containers.length > 0) {
        onSelectContainer(pod.containers[0])
      }
    }
  }

  const handleContainerClick = (container: string) => {
    onSelectContainer(container)
  }

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'running':
        return 'success'
      case 'pending':
        return 'warning'
      case 'failed':
      case 'error':
      case 'crashloopbackoff':
        return 'destructive'
      default:
        return 'secondary'
    }
  }

  if (isCollapsed) {
    return (
      <div className="w-12 h-full bg-card border-r border-border flex flex-col items-center py-2">
        <Button variant="ghost" size="icon" onClick={onToggleCollapse} className="h-8 w-8">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    )
  }

  return (
    <div
      ref={sidebarRef}
      className="h-full bg-card border-r border-border flex flex-col relative"
      style={{ width: `${width}px` }}
    >
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h2 className="text-sm font-semibold">K8s Explorer</h2>
        <Button variant="ghost" size="icon" onClick={onToggleCollapse} className="h-7 w-7">
          <ChevronLeft className="h-4 w-4" />
        </Button>
      </div>

      <div className="p-2 border-b border-border">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search..."
            className="h-8 pl-8 pr-8 text-xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2">
          {namespacesLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : filteredNamespaces.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              {searchQuery ? 'No matches' : 'No namespaces'}
            </p>
          ) : (
            <div className="space-y-0.5">
              {filteredNamespaces.map((ns) => (
                <div key={ns.name}>
                  <button
                    onClick={() => handleNamespaceClick(ns.name)}
                    className={cn(
                      'w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm',
                      'hover:bg-accent transition-colors',
                      expandedNamespace === ns.name && 'bg-accent'
                    )}
                  >
                    {expandedNamespace === ns.name ? (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    )}
                    <span className="truncate flex-1 text-left">{ns.name}</span>
                  </button>

                  {expandedNamespace === ns.name && selectedNamespace === ns.name && (
                    <div className="ml-4 mt-1 space-y-0.5">
                      {podsLoading ? (
                        <div className="flex items-center gap-2 py-2 pl-2">
                          <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">Loading...</span>
                        </div>
                      ) : filteredPods.length === 0 ? (
                        <p className="text-xs text-muted-foreground pl-6 py-2">No pods</p>
                      ) : (
                        filteredPods.map((pod) => (
                          <div key={pod.name}>
                            <button
                              onClick={() => handlePodClick(pod)}
                              className={cn(
                                'w-full flex items-center gap-2 px-2 py-1 rounded-md text-xs',
                                'hover:bg-accent transition-colors',
                                selectedPod === pod.name && 'bg-primary/20 text-primary'
                              )}
                            >
                              {pod.containers.length > 1 ? (
                                expandedPod === pod.name ? (
                                  <ChevronDown className="h-3 w-3 text-muted-foreground" />
                                ) : (
                                  <ChevronRight className="h-3 w-3 text-muted-foreground" />
                                )
                              ) : (
                                <Box className="h-3 w-3 text-muted-foreground" />
                              )}
                              <span className="truncate flex-1 text-left">{pod.name}</span>
                              <Badge variant={getStatusColor(pod.status)} className="text-[10px] px-1 py-0">
                                {pod.status}
                              </Badge>
                            </button>

                            {expandedPod === pod.name && pod.containers.length > 1 && (
                              <div className="ml-5 mt-0.5 space-y-0.5">
                                {pod.containers.map((container) => (
                                  <button
                                    key={container}
                                    onClick={() => handleContainerClick(container)}
                                    className={cn(
                                      'w-full flex items-center gap-2 px-2 py-1 rounded-md text-xs',
                                      'hover:bg-accent transition-colors',
                                      selectedContainer === container && 'bg-primary/20 text-primary'
                                    )}
                                  >
                                    <Box className="h-2.5 w-2.5 text-muted-foreground" />
                                    <span className="truncate">{container}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Resize handle */}
      <div
        className={cn(
          'absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-primary/50 transition-colors',
          isResizing && 'bg-primary/50'
        )}
        onMouseDown={() => setIsResizing(true)}
      />
    </div>
  )
}
