import { useEffect, useRef, useCallback, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2, ArrowDown, Pause, Play } from 'lucide-react'
import { api } from '@/services/api'
import { useLogsStore } from '@/stores/logs'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'

interface LogViewerProps {
  namespace: string | null
  pod: string | null
  container?: string | null
}

export function LogViewer({ namespace, pod, container }: LogViewerProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const [autoScroll, setAutoScroll] = useState(true)
  const [isPaused, setIsPaused] = useState(false)

  const {
    logs,
    oldestTimestamp,
    newestTimestamp,
    hasMoreOlder,
    isLoadingMore,
    setInitialLogs,
    appendNewLogs,
    prependOlderLogs,
    setLoadingMore,
    setPodContext,
    clearLogs,
  } = useLogsStore()

  // Reset on pod change
  useEffect(() => {
    if (namespace && pod) {
      setPodContext(namespace, pod)
    } else {
      clearLogs()
    }
  }, [namespace, pod, container, setPodContext, clearLogs])

  // Initial log fetch
  const { isLoading: initialLoading } = useQuery({
    queryKey: ['logs', namespace, pod, container, 'initial'],
    queryFn: async () => {
      const response = await api.kubernetes.getPodLogsPaginated(namespace!, pod!, {
        container: container || undefined,
        tail: 500,
      })
      setInitialLogs(response.logs, response.has_more)
      return response
    },
    enabled: !!namespace && !!pod,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
  })

  // Poll for new logs
  useQuery({
    queryKey: ['logs', namespace, pod, container, 'poll', newestTimestamp],
    queryFn: async () => {
      if (!newestTimestamp || isPaused) return null
      const response = await api.kubernetes.getPodLogsPaginated(namespace!, pod!, {
        container: container || undefined,
        sinceTime: newestTimestamp,
      })
      if (response.logs.length > 0) {
        appendNewLogs(response.logs)
      }
      return response
    },
    enabled: !!namespace && !!pod && !!newestTimestamp && !isPaused,
    refetchInterval: 2000,
    refetchOnWindowFocus: false,
  })

  // Load older logs (infinite scroll up)
  const loadOlderLogs = useCallback(async () => {
    if (!namespace || !pod || !oldestTimestamp || isLoadingMore || !hasMoreOlder) {
      return
    }

    setLoadingMore(true)
    try {
      const response = await api.kubernetes.getOlderLogs(namespace, pod, oldestTimestamp, {
        container: container || undefined,
        limit: 200,
      })
      prependOlderLogs(response.logs, response.has_more)
    } catch (error) {
      console.error('Failed to load older logs:', error)
    } finally {
      setLoadingMore(false)
    }
  }, [namespace, pod, container, oldestTimestamp, isLoadingMore, hasMoreOlder, setLoadingMore, prependOlderLogs])

  // Handle scroll
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget
    const isAtBottom = target.scrollHeight - target.scrollTop - target.clientHeight < 50
    const isAtTop = target.scrollTop < 100

    setAutoScroll(isAtBottom)

    if (isAtTop && hasMoreOlder && !isLoadingMore) {
      loadOlderLogs()
    }
  }, [hasMoreOlder, isLoadingMore, loadOlderLogs])

  // Auto-scroll to bottom
  useEffect(() => {
    if (autoScroll && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [logs, autoScroll])

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    setAutoScroll(true)
  }

  const formatTimestamp = (timestamp: string) => {
    try {
      const date = new Date(timestamp)
      return date.toLocaleTimeString('en-US', {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        fractionalSecondDigits: 3,
      })
    } catch {
      return timestamp
    }
  }

  if (!namespace || !pod) {
    return (
      <div className="h-full flex items-center justify-center bg-card rounded-lg border border-border">
        <p className="text-sm text-muted-foreground">Select a pod to view logs</p>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col bg-card rounded-lg border border-border overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-muted/50">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">Logs</span>
          <span className="text-xs text-muted-foreground">
            {pod}{container ? ` / ${container}` : ''}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsPaused(!isPaused)}
            className="h-7 px-2"
          >
            {isPaused ? (
              <>
                <Play className="h-3 w-3 mr-1" />
                Resume
              </>
            ) : (
              <>
                <Pause className="h-3 w-3 mr-1" />
                Pause
              </>
            )}
          </Button>
          {!autoScroll && (
            <Button
              variant="ghost"
              size="sm"
              onClick={scrollToBottom}
              className="h-7 px-2"
            >
              <ArrowDown className="h-3 w-3 mr-1" />
              Latest
            </Button>
          )}
        </div>
      </div>

      {/* Log content */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-auto custom-scrollbar"
        onScroll={handleScroll}
      >
        {initialLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            <span className="ml-2 text-sm text-muted-foreground">Loading logs...</span>
          </div>
        ) : logs.length === 0 ? (
          <div className="flex items-center justify-center py-8">
            <p className="text-sm text-muted-foreground">No logs available</p>
          </div>
        ) : (
          <div className="p-2">
            {/* Loading older indicator */}
            {isLoadingMore && (
              <div className="flex items-center justify-center py-2">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                <span className="ml-2 text-xs text-muted-foreground">Loading older logs...</span>
              </div>
            )}

            {/* Log lines */}
            {logs.map((log, index) => (
              <div
                key={`${log.timestamp}-${index}`}
                className={cn(
                  'flex gap-3 py-0.5 px-2 hover:bg-muted/50 rounded',
                  'font-mono text-xs leading-5'
                )}
              >
                <span className="text-muted-foreground flex-shrink-0 select-none w-20">
                  {formatTimestamp(log.timestamp)}
                </span>
                <span className="text-foreground whitespace-pre-wrap break-all">
                  {log.content}
                </span>
              </div>
            ))}

            {/* Bottom ref for auto-scroll */}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Status bar */}
      <div className="flex items-center justify-between px-4 py-1.5 border-t border-border bg-muted/30 text-xs text-muted-foreground">
        <span>{logs.length} lines</span>
        <span className={cn(isPaused ? 'text-warning' : 'text-success')}>
          {isPaused ? 'Paused' : 'Live'}
        </span>
      </div>
    </div>
  )
}
