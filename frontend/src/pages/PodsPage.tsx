import { useState, useRef, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  Box,
  Search,
  Terminal,
  Eye,
  RefreshCw,
  ChevronDown,
  Send,
  Loader2,
  X,
  Maximize2,
  Minimize2
} from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import * as Select from '@radix-ui/react-select'
import { api } from '@/services/api'
import type { NamespaceInfo, PodInfo } from '@/types/api'
import toast from 'react-hot-toast'

interface KubectlCommand {
  id: string
  command: string
  output: string
  error: string
  exitStatus: number
  timestamp: Date
}

export function PodsPage() {
  const navigate = useNavigate()
  const [selectedNamespace, setSelectedNamespace] = useState(() => {
    return localStorage.getItem('selectedNamespace') || 'default'
  })
  const [searchTerm, setSearchTerm] = useState('')
  const [showTerminal, setShowTerminal] = useState(false)
  const [terminalExpanded, setTerminalExpanded] = useState(false)

  const { data: namespaces } = useQuery({
    queryKey: ['namespaces'],
    queryFn: api.kubernetes.getNamespaces
  })

  const { data: pods, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['pods', selectedNamespace],
    queryFn: () => api.kubernetes.getPods(selectedNamespace),
    refetchInterval: 10000
  })

  const filteredPods = pods?.filter((pod: PodInfo) =>
    pod.name.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'running': return 'bg-green-500'
      case 'pending': return 'bg-yellow-500'
      case 'failed': return 'bg-red-500'
      case 'succeeded': return 'bg-blue-500'
      default: return 'bg-gray-500'
    }
  }

  return (
    <div className="min-h-screen p-6">
      <div
        className="mb-8"
      >
        <h1 className="text-4xl font-bold text-gradient mb-2">Pod Management</h1>
        <p className="text-muted-foreground">Monitor and manage your Kubernetes pods</p>
      </div>

      {/* Controls */}
      <div
        className="mb-6"
      >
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
                placeholder="Search pods..."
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

            {/* Terminal Button */}
            <button
              onClick={() => setShowTerminal(!showTerminal)}
              className={`p-2 rounded-lg transition-colors ${
                showTerminal ? 'bg-primary/20 text-primary' : 'bg-white/5 hover:bg-white/10'
              }`}
              title="Kubectl Terminal"
            >
              <Terminal className="w-5 h-5" />
            </button>
          </div>
        </GlassCard>
      </div>

      {/* Pods Table */}
      <div
      >
        <GlassCard className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="text-left p-4 text-sm font-medium text-muted-foreground">Status</th>
                  <th className="text-left p-4 text-sm font-medium text-muted-foreground">Name</th>
                  <th className="text-left p-4 text-sm font-medium text-muted-foreground">Ready</th>
                  <th className="text-left p-4 text-sm font-medium text-muted-foreground">Restarts</th>
                  <th className="text-left p-4 text-sm font-medium text-muted-foreground">Age</th>
                  <th className="text-left p-4 text-sm font-medium text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="text-center p-8">
                      <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto" />
                    </td>
                  </tr>
                ) : filteredPods?.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center p-8 text-muted-foreground">
                      No pods found
                    </td>
                  </tr>
                ) : (
                  filteredPods?.map((pod: PodInfo, index: number) => (
                    <tr
                      key={pod.name}
                      className="border-b border-white/5 hover:bg-white/5 transition-colors"
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${getStatusColor(pod.status)}`} />
                          <span className="text-sm">{pod.status}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <div>
                          <p className="font-medium">{pod.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {pod.containers?.join(', ')}
                          </p>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className="text-sm">{pod.ready}</span>
                      </td>
                      <td className="p-4">
                        <span className="text-sm">{pod.restarts}</span>
                      </td>
                      <td className="p-4">
                        <span className="text-sm text-muted-foreground">
                          {new Date(pod.age).toLocaleDateString()}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex gap-2">
                          <button
                            onClick={() => navigate(`/logs/${selectedNamespace}/${pod.name}`)}
                            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
                            title="View Logs"
                          >
                            <Terminal className="w-4 h-4" />
                          </button>
                          <button
                            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </div>

      {/* Kubectl Terminal */}
      {showTerminal && (
        <div className="mt-6">
          <KubectlTerminal
            namespace={selectedNamespace}
            expanded={terminalExpanded}
            onToggleExpand={() => setTerminalExpanded(!terminalExpanded)}
            onClose={() => setShowTerminal(false)}
          />
        </div>
      )}
    </div>
  )
}

// Kubectl Terminal Component
interface KubectlTerminalProps {
  namespace: string
  expanded: boolean
  onToggleExpand: () => void
  onClose: () => void
}

function KubectlTerminal({ namespace, expanded, onToggleExpand, onClose }: KubectlTerminalProps) {
  const [command, setCommand] = useState('')
  const [history, setHistory] = useState<KubectlCommand[]>([])
  const [isExecuting, setIsExecuting] = useState(false)
  const [commandHistory, setCommandHistory] = useState<string[]>([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  const outputRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    outputRef.current?.scrollTo(0, outputRef.current.scrollHeight)
  }, [history])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const executeCommand = async () => {
    if (!command.trim() || isExecuting) return

    const inputCommand = command.trim()
    let fullCommand = inputCommand

    // Auto-prefix with kubectl if not present
    if (!inputCommand.startsWith('kubectl')) {
      fullCommand = `kubectl ${inputCommand}`
    }

    // Auto-add namespace if not specified and command supports it
    if (!fullCommand.includes('-n ') && !fullCommand.includes('--namespace') && !fullCommand.includes('--all-namespaces')) {
      const namespaceCommands = ['get', 'describe', 'logs', 'exec', 'delete', 'apply', 'create', 'edit', 'scale', 'rollout']
      const hasNamespaceCommand = namespaceCommands.some(cmd => fullCommand.includes(` ${cmd} `))
      if (hasNamespaceCommand) {
        fullCommand = fullCommand.replace(/^kubectl /, `kubectl -n ${namespace} `)
      }
    }

    setIsExecuting(true)
    setCommand('')
    setCommandHistory(prev => [...prev, inputCommand])
    setHistoryIndex(-1)

    try {
      const result = await api.kubernetes.executeCommand(fullCommand)

      setHistory(prev => [...prev, {
        id: Date.now().toString(),
        command: fullCommand,
        output: result.stdout || '',
        error: result.stderr || '',
        exitStatus: result.exit_status,
        timestamp: new Date()
      }])
    } catch (error: any) {
      const errorMessage = error.response?.data?.detail || error.message || 'Command execution failed'
      toast.error(errorMessage)

      setHistory(prev => [...prev, {
        id: Date.now().toString(),
        command: fullCommand,
        output: '',
        error: errorMessage,
        exitStatus: -1,
        timestamp: new Date()
      }])
    } finally {
      setIsExecuting(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      executeCommand()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (commandHistory.length > 0) {
        const newIndex = historyIndex < commandHistory.length - 1 ? historyIndex + 1 : historyIndex
        setHistoryIndex(newIndex)
        setCommand(commandHistory[commandHistory.length - 1 - newIndex] || '')
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (historyIndex > 0) {
        const newIndex = historyIndex - 1
        setHistoryIndex(newIndex)
        setCommand(commandHistory[commandHistory.length - 1 - newIndex] || '')
      } else if (historyIndex === 0) {
        setHistoryIndex(-1)
        setCommand('')
      }
    }
  }

  const clearHistory = () => {
    setHistory([])
  }

  return (
    <GlassCard className={`transition-all duration-300 ${expanded ? 'fixed inset-4 z-50 flex flex-col' : ''}`}>
      {/* Terminal Header */}
      <div className="flex items-center justify-between p-3 border-b border-white/10 flex-shrink-0">
        <div className="flex items-center gap-2">
          <Terminal className="w-5 h-5 text-primary" />
          <span className="font-semibold">Kubectl Terminal</span>
          <span className="text-xs text-muted-foreground bg-white/10 px-2 py-0.5 rounded">
            namespace: {namespace}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={clearHistory}
            className="text-xs px-2 py-1 bg-white/5 hover:bg-white/10 rounded transition-colors"
          >
            Clear
          </button>
          <button
            onClick={onToggleExpand}
            className="p-1 hover:bg-white/10 rounded transition-colors"
            title={expanded ? 'Minimize' : 'Maximize'}
          >
            {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onClose}
            className="p-1 hover:bg-white/10 rounded transition-colors"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Terminal Output */}
      <div
        ref={outputRef}
        className={`overflow-y-auto font-mono text-sm ${
          expanded ? 'flex-1 min-h-0' : 'h-64'
        }`}
        style={{ padding: '12px', backgroundColor: '#0d1117' }}
      >
        {/* Welcome message */}
        {history.length === 0 && (
          <div style={{ color: '#8b949e' }} className="mb-4">
            <p>Welcome to kubectl terminal.</p>
            <p className="mt-1">Commands are auto-prefixed with 'kubectl' and namespace '{namespace}'.</p>
            <p className="mt-1">Examples:</p>
            <p style={{ color: '#58a6ff' }} className="ml-2">get pods</p>
            <p style={{ color: '#58a6ff' }} className="ml-2">describe pod my-pod</p>
            <p style={{ color: '#58a6ff' }} className="ml-2">get svc</p>
            <p style={{ color: '#58a6ff' }} className="ml-2">get all</p>
          </div>
        )}

        {/* Command history */}
        {history.map((item) => (
          <div key={item.id} className="mb-4">
            {/* Command line */}
            <div className="flex items-center gap-2">
              <span style={{ color: '#3fb950' }}>$</span>
              <span style={{ color: '#f0f6fc' }}>{item.command}</span>
              <span style={{ color: item.exitStatus === 0 ? '#3fb950' : '#f85149' }} className="ml-auto text-xs">
                [{item.exitStatus}]
              </span>
            </div>

            {/* Output */}
            {item.output && (
              <pre style={{ color: '#c9d1d9' }} className="mt-1 whitespace-pre-wrap break-all">
                {item.output}
              </pre>
            )}

            {/* Error */}
            {item.error && (
              <pre style={{ color: '#f85149' }} className="mt-1 whitespace-pre-wrap break-all">
                {item.error}
              </pre>
            )}
          </div>
        ))}

        {/* Loading indicator */}
        {isExecuting && (
          <div className="flex items-center gap-2" style={{ color: '#8b949e' }}>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Executing...</span>
          </div>
        )}
      </div>

      {/* Terminal Input */}
      <div className="p-3 flex-shrink-0" style={{ backgroundColor: '#161b22', borderTop: '1px solid #30363d' }}>
        <div className="flex items-center gap-2">
          <span style={{ color: '#3fb950' }} className="font-mono">$</span>
          <span style={{ color: '#8b949e' }} className="font-mono text-sm">kubectl</span>
          <input
            ref={inputRef}
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="get pods, describe svc my-service, ..."
            className="flex-1 bg-transparent border-none outline-none font-mono text-sm"
            style={{ color: '#f0f6fc' }}
            disabled={isExecuting}
          />
          <button
            onClick={executeCommand}
            disabled={isExecuting || !command.trim()}
            className="p-2 bg-primary/20 hover:bg-primary/30 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isExecuting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </GlassCard>
  )
}