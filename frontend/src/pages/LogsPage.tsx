import { useEffect, useRef, useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Download, Pause, Play, Trash2, Terminal, Loader2, Send } from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import { api } from '@/services/api'
import { useLogsStore, LogLine } from '@/stores/logs'
import type { CommandHistory, PodExecResponse } from '@/types/api'
import toast from 'react-hot-toast'

export function LogsPage() {
  const { namespace, pod } = useParams()
  const navigate = useNavigate()
  const logsContainerRef = useRef<HTMLDivElement>(null)
  const logsEndRef = useRef<HTMLDivElement>(null)
  const [autoScroll, setAutoScroll] = useState(true)
  const [filter, setFilter] = useState('')
  const [showCommandPanel, setShowCommandPanel] = useState(false)

  // Logs store
  const {
    logs,
    oldestTimestamp,
    newestTimestamp,
    isLoadingMore,
    hasMoreOlder,
    setInitialLogs,
    appendNewLogs,
    prependOlderLogs,
    setLoadingMore,
    setPodContext,
    clearLogs,
  } = useLogsStore()

  // Set pod context on mount and clear logs when pod changes
  useEffect(() => {
    if (namespace && pod) {
      setPodContext(namespace, pod)
    }
    // Clear logs when unmounting or pod changes
    return () => {
      clearLogs()
    }
  }, [namespace, pod, setPodContext, clearLogs])

  // Initial load - always fetch when pod context is set
  const { isLoading: isInitialLoading, refetch: refetchInitial } = useQuery({
    queryKey: ['logs-initial', namespace, pod],
    queryFn: async () => {
      const result = await api.kubernetes.getPodLogsPaginated(namespace!, pod!, { tail: 100 })
      setInitialLogs(result.logs, result.has_more)
      return result
    },
    enabled: !!namespace && !!pod,
    staleTime: 0,
  })

  // Poll for new logs
  useQuery({
    queryKey: ['logs-poll', namespace, pod, newestTimestamp],
    queryFn: async () => {
      if (!newestTimestamp) return null
      const result = await api.kubernetes.getPodLogsPaginated(namespace!, pod!, {
        sinceTime: newestTimestamp,
      })
      if (result.logs.length > 0) {
        appendNewLogs(result.logs)
      }
      return result
    },
    enabled: !!namespace && !!pod && !!newestTimestamp && autoScroll,
    refetchInterval: autoScroll ? 5000 : false,
  })

  // Auto scroll to bottom when new logs arrive
  useEffect(() => {
    if (autoScroll && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [logs, autoScroll])

  // Load older logs when scrolling to top
  const loadOlderLogs = useCallback(async () => {
    if (!oldestTimestamp || isLoadingMore || !hasMoreOlder) return

    setLoadingMore(true)
    try {
      const result = await api.kubernetes.getOlderLogs(namespace!, pod!, oldestTimestamp, {
        limit: 100,
      })

      // Save current scroll position
      const container = logsContainerRef.current
      const scrollHeightBefore = container?.scrollHeight || 0

      prependOlderLogs(result.logs, result.has_more)

      // Restore scroll position after prepending
      requestAnimationFrame(() => {
        if (container) {
          const scrollHeightAfter = container.scrollHeight
          container.scrollTop = scrollHeightAfter - scrollHeightBefore
        }
      })
    } catch (error) {
      console.error('Failed to load older logs:', error)
    } finally {
      setLoadingMore(false)
    }
  }, [namespace, pod, oldestTimestamp, isLoadingMore, hasMoreOlder, setLoadingMore, prependOlderLogs])

  // Scroll event handler for loading older logs
  const handleScroll = useCallback(() => {
    const container = logsContainerRef.current
    if (!container) return

    // If scrolled near the top (within 100px), load older logs
    if (container.scrollTop < 100 && hasMoreOlder && !isLoadingMore) {
      loadOlderLogs()
    }
  }, [hasMoreOlder, isLoadingMore, loadOlderLogs])

  // Attach scroll event listener
  useEffect(() => {
    const container = logsContainerRef.current
    if (!container) return

    container.addEventListener('scroll', handleScroll)
    return () => container.removeEventListener('scroll', handleScroll)
  }, [handleScroll])

  const getLogLineColor = (line: string) => {
    const lowerLine = line.toLowerCase()
    if (lowerLine.includes('error') || lowerLine.includes('err') || lowerLine.includes('fatal')) {
      return 'text-red-400'
    }
    if (lowerLine.includes('warn') || lowerLine.includes('warning')) {
      return 'text-yellow-400'
    }
    if (lowerLine.includes('debug') || lowerLine.includes('trace')) {
      return 'text-blue-400'
    }
    // INFO and default - black
    return 'text-black'
  }

  const filteredLogs = filter
    ? logs.filter((log) => log.content.toLowerCase().includes(filter.toLowerCase()))
    : logs

  const handleDownload = () => {
    const logContent = logs.map((log) => log.raw_line).join('\n')
    const blob = new Blob([logContent], { type: 'text/plain' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${pod}-logs.txt`
    a.click()
    window.URL.revokeObjectURL(url)
  }

  const handleClearLogs = () => {
    clearLogs()
    setFilter('')
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', padding: '24px', overflow: 'hidden' }}>
      {/* Header */}
      <div style={{ marginBottom: '16px', flexShrink: 0 }}>
        <button
          onClick={() => navigate('/pods')}
          className="inline-flex items-center gap-2 mb-4 text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Pods
        </button>

        <h1 className="text-3xl font-bold text-gradient mb-2">Pod Logs</h1>
        <p className="text-muted-foreground">
          {namespace} / {pod}
        </p>
      </div>

      {/* Controls */}
      <div style={{ marginBottom: '16px', flexShrink: 0 }}>
        <GlassCard className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <input
              type="text"
              placeholder="Filter logs..."
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="flex-1 px-4 py-2 bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:border-primary/50 focus:bg-white/10 transition-all"
            />

            <div className="flex gap-2">
              <button
                onClick={() => setAutoScroll(!autoScroll)}
                className={`p-2 rounded-lg transition-colors ${
                  autoScroll ? 'bg-primary/20 text-primary' : 'bg-white/5 hover:bg-white/10'
                }`}
                title={autoScroll ? 'Pause auto-scroll' : 'Resume auto-scroll'}
              >
                {autoScroll ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              </button>

              <button
                onClick={handleDownload}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
                title="Download logs"
              >
                <Download className="w-5 h-5" />
              </button>

              <button
                onClick={handleClearLogs}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
                title="Clear logs"
              >
                <Trash2 className="w-5 h-5" />
              </button>

              <button
                onClick={() => setShowCommandPanel(!showCommandPanel)}
                className={`p-2 rounded-lg transition-colors ${
                  showCommandPanel ? 'bg-primary/20 text-primary' : 'bg-white/5 hover:bg-white/10'
                }`}
                title="Execute command in pod"
              >
                <Terminal className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Log stats */}
          <div className="mt-3 flex gap-4 text-sm text-muted-foreground">
            <span>Lines: {logs.length}</span>
            {hasMoreOlder && <span>More logs available (scroll up)</span>}
          </div>
        </GlassCard>
      </div>

      {/* Main content area */}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: showCommandPanel ? '16px' : '0' }}>
        {/* Logs Display */}
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              flex: 1,
              minHeight: 0,
              position: 'relative',
              borderRadius: '16px',
              border: '1px solid rgba(255,255,255,0.2)',
              background: 'linear-gradient(to bottom right, rgba(255,255,255,0.1), rgba(255,255,255,0.05), transparent)',
              backdropFilter: 'blur(24px)'
            }}
          >
            {isInitialLoading ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" />
              </div>
            ) : (
              <>
                {/* Load more button at top */}
                {hasMoreOlder && (
                  <div style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    zIndex: 20,
                    display: 'flex',
                    justifyContent: 'center',
                    padding: '8px',
                    background: 'rgba(0,0,0,0.7)',
                    backdropFilter: 'blur(4px)',
                    borderTopLeftRadius: '16px',
                    borderTopRightRadius: '16px'
                  }}>
                    <button
                      onClick={loadOlderLogs}
                      disabled={isLoadingMore}
                      className="px-4 py-1 text-sm bg-primary/20 hover:bg-primary/30 rounded-lg disabled:opacity-50 flex items-center gap-2"
                    >
                      {isLoadingMore ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Loading...
                        </>
                      ) : (
                        'Load older logs'
                      )}
                    </button>
                  </div>
                )}

                {/* Scrollable logs container - 핵심: position absolute + inset 0 + overflow scroll */}
                <div
                  ref={logsContainerRef}
                  style={{
                    position: 'absolute',
                    top: hasMoreOlder ? '40px' : '0',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    overflowY: 'scroll',
                    overflowX: 'auto',
                    padding: '16px'
                  }}
                >
                  <pre style={{ fontSize: '14px', fontFamily: 'monospace', whiteSpace: 'pre-wrap', margin: 0 }}>
                    {filteredLogs.length > 0 ? (
                      filteredLogs.map((log: LogLine, index: number) => (
                        <div key={`${log.timestamp}-${index}`} className={`${getLogLineColor(log.content)}`} style={{ padding: '2px 0' }}>
                          <span style={{ color: '#6b7280', marginRight: '8px', fontSize: '12px', userSelect: 'none' }}>
                            {new Date(log.timestamp).toLocaleTimeString()}
                          </span>
                          {log.content || '\u00A0'}
                        </div>
                      ))
                    ) : (
                      <div style={{ color: '#9ca3af', textAlign: 'center', padding: '32px 0' }}>No logs available</div>
                    )}
                  </pre>
                  <div ref={logsEndRef} />
                </div>
              </>
            )}
          </div>
        </div>

        {/* Command Executor Panel */}
        {showCommandPanel && (
          <div style={{ width: '384px', minHeight: 0 }}>
            <CommandExecutor namespace={namespace!} pod={pod!} />
          </div>
        )}
      </div>
    </div>
  )
}

// Command Executor Component
interface CommandExecutorProps {
  namespace: string
  pod: string
  container?: string
}

function CommandExecutor({ namespace, pod, container }: CommandExecutorProps) {
  const [command, setCommand] = useState('')
  const [history, setHistory] = useState<CommandHistory[]>([])
  const [isExecuting, setIsExecuting] = useState(false)
  const historyEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    historyEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [history])

  const executeCommand = async () => {
    if (!command.trim() || isExecuting) return

    setIsExecuting(true)
    try {
      const result: PodExecResponse = await api.kubernetes.executePodCommand({
        namespace,
        pod,
        container,
        command: command.trim(),
      })

      setHistory((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          command: command.trim(),
          response: result,
          timestamp: new Date(),
        },
      ])
      setCommand('')
    } catch (error: any) {
      const errorMessage = error.response?.data?.detail || error.message || 'Command execution failed'
      toast.error(errorMessage)

      setHistory((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          command: command.trim(),
          response: {
            stdout: '',
            stderr: errorMessage,
            exit_code: -1,
            executed_command: command.trim(),
          },
          timestamp: new Date(),
        },
      ])
    } finally {
      setIsExecuting(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      executeCommand()
    }
  }

  return (
    <GlassCard className="p-4 h-full flex flex-col">
      <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
        <Terminal className="w-5 h-5" />
        Execute Command
      </h3>

      <p className="text-xs text-muted-foreground mb-3">
        Run commands inside the pod. Dangerous commands (rm, kill, etc.) are blocked.
      </p>

      {/* Command input */}
      <div className="flex gap-2 mb-4">
        <input
          type="text"
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="e.g., ls -la, cat /etc/hosts"
          className="flex-1 px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-sm focus:outline-none focus:border-primary/50 focus:bg-white/10 transition-all"
          disabled={isExecuting}
        />
        <button
          onClick={executeCommand}
          disabled={isExecuting || !command.trim()}
          className="px-3 py-2 bg-primary/20 hover:bg-primary/30 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isExecuting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Command history */}
      <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3">
        {history.length === 0 ? (
          <div className="text-center text-muted-foreground text-sm py-8">
            No commands executed yet
          </div>
        ) : (
          history.map((item) => (
            <div key={item.id} className="bg-black/20 rounded-lg p-3">
              <div className="flex items-center gap-2 text-sm mb-2">
                <span className="text-primary">$</span>
                <span className="font-mono text-gray-300">{item.command}</span>
                <span
                  className={`ml-auto text-xs ${
                    item.response.exit_code === 0 ? 'text-green-400' : 'text-red-400'
                  }`}
                >
                  exit: {item.response.exit_code}
                </span>
              </div>
              {item.response.stdout && (
                <pre className="text-xs font-mono whitespace-pre-wrap text-gray-300 max-h-40 overflow-y-auto">
                  {item.response.stdout}
                </pre>
              )}
              {item.response.stderr && (
                <pre className="text-xs font-mono whitespace-pre-wrap text-red-400 max-h-40 overflow-y-auto mt-1">
                  {item.response.stderr}
                </pre>
              )}
              <div className="text-xs text-muted-foreground mt-2">
                {item.timestamp.toLocaleTimeString()}
              </div>
            </div>
          ))
        )}
        <div ref={historyEndRef} />
      </div>
    </GlassCard>
  )
}
