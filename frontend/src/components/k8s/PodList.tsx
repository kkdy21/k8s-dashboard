import { useQuery } from '@tanstack/react-query'
import { Box, Loader2, RefreshCw } from 'lucide-react'
import { api } from '@/services/api'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { PodInfo } from '@/types/api'

interface PodListProps {
  namespace: string
  selectedPod: string | null
  onSelectPod: (pod: PodInfo) => void
}

export function PodList({ namespace, selectedPod, onSelectPod }: PodListProps) {
  const { data: pods = [], isLoading, refetch, isFetching } = useQuery<PodInfo[]>({
    queryKey: ['pods', namespace],
    queryFn: () => api.kubernetes.getPods(namespace),
    enabled: !!namespace,
    refetchInterval: 10000,
  })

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

  if (!namespace) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground">
        <p className="text-sm">Select a namespace to view pods</p>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between p-3 border-b border-border">
        <h3 className="text-sm font-medium">Pods in {namespace}</h3>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => refetch()}
          disabled={isFetching}
          className="h-7 w-7"
        >
          <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : pods.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            No pods found in this namespace
          </p>
        ) : (
          <div className="p-2 space-y-1">
            {pods.map((pod) => (
              <button
                key={pod.name}
                onClick={() => onSelectPod(pod)}
                className={cn(
                  'w-full flex items-center gap-3 p-2 rounded-md text-sm transition-colors',
                  'hover:bg-accent',
                  selectedPod === pod.name && 'bg-primary/20'
                )}
              >
                <Box className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <div className="flex-1 min-w-0 text-left">
                  <p className="truncate font-medium">{pod.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Ready: {pod.ready} | Restarts: {pod.restarts}
                  </p>
                </div>
                <Badge variant={getStatusColor(pod.status)} className="text-[10px]">
                  {pod.status}
                </Badge>
              </button>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  )
}
