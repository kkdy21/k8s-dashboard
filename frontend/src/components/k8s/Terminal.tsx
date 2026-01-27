import { useState, useRef, useEffect, useCallback } from 'react'
import { Terminal as TerminalIcon, Loader2, X } from 'lucide-react'
import { api } from '@/services/api'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'

interface CommandResult {
  id: string
  command: string
  stdout: string
  stderr: string
  exitCode: number
  timestamp: Date
  type: 'kubectl' | 'pod-exec'
}

interface TerminalProps {
  namespace: string | null
  pod: string | null
  container?: string | null
}

export function Terminal({ namespace, pod, container }: TerminalProps) {
  const [activeTab, setActiveTab] = useState<'kubectl' | 'pod-exec'>('kubectl')
  const [command, setCommand] = useState('')
  const [isExecuting, setIsExecuting] = useState(false)
  const [history, setHistory] = useState<CommandResult[]>([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to bottom when new results come in
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [history])

  // Focus input on mount and tab change
  useEffect(() => {
    inputRef.current?.focus()
  }, [activeTab])

  const executeKubectl = useCallback(async (cmd: string) => {
    setIsExecuting(true)
    const resultId = Date.now().toString()

    try {
      const response = await api.kubernetes.executeCommand(cmd)
      const result: CommandResult = {
        id: resultId,
        command: cmd,
        stdout: response.stdout,
        stderr: response.stderr,
        exitCode: response.exit_status,
        timestamp: new Date(),
        type: 'kubectl',
      }
      setHistory((prev) => [...prev, result])
    } catch (error: any) {
      const result: CommandResult = {
        id: resultId,
        command: cmd,
        stdout: '',
        stderr: error.response?.data?.detail || error.message || 'Command failed',
        exitCode: 1,
        timestamp: new Date(),
        type: 'kubectl',
      }
      setHistory((prev) => [...prev, result])
    } finally {
      setIsExecuting(false)
    }
  }, [])

  const executePodCommand = useCallback(async (cmd: string) => {
    if (!namespace || !pod) return

    setIsExecuting(true)
    const resultId = Date.now().toString()

    try {
      const response = await api.kubernetes.executePodCommand({
        namespace,
        pod,
        container: container || undefined,
        command: cmd,
      })
      const result: CommandResult = {
        id: resultId,
        command: cmd,
        stdout: response.stdout,
        stderr: response.stderr,
        exitCode: response.exit_code,
        timestamp: new Date(),
        type: 'pod-exec',
      }
      setHistory((prev) => [...prev, result])
    } catch (error: any) {
      const result: CommandResult = {
        id: resultId,
        command: cmd,
        stdout: '',
        stderr: error.response?.data?.detail || error.message || 'Command failed',
        exitCode: 1,
        timestamp: new Date(),
        type: 'pod-exec',
      }
      setHistory((prev) => [...prev, result])
    } finally {
      setIsExecuting(false)
    }
  }, [namespace, pod, container])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedCommand = command.trim()
    if (!trimmedCommand || isExecuting) return

    setCommand('')
    setHistoryIndex(-1)

    if (activeTab === 'kubectl') {
      await executeKubectl(trimmedCommand)
    } else {
      await executePodCommand(trimmedCommand)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const commandHistory = history.filter((h) => h.type === activeTab)

    if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (commandHistory.length > 0) {
        const newIndex = historyIndex < commandHistory.length - 1 ? historyIndex + 1 : historyIndex
        setHistoryIndex(newIndex)
        setCommand(commandHistory[commandHistory.length - 1 - newIndex]?.command || '')
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (historyIndex > 0) {
        const newIndex = historyIndex - 1
        setHistoryIndex(newIndex)
        setCommand(commandHistory[commandHistory.length - 1 - newIndex]?.command || '')
      } else {
        setHistoryIndex(-1)
        setCommand('')
      }
    }
  }

  const clearHistory = () => {
    setHistory((prev) => prev.filter((h) => h.type !== activeTab))
  }

  const filteredHistory = history.filter((h) => h.type === activeTab)

  return (
    <div className="h-full flex flex-col bg-card rounded-lg border border-border overflow-hidden">
      {/* Tabs */}
      <div className="border-b border-border">
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'kubectl' | 'pod-exec')}>
          <div className="flex items-center justify-between px-2">
            <TabsList className="h-9 bg-transparent">
              <TabsTrigger value="kubectl" className="text-xs">
                <TerminalIcon className="h-3 w-3 mr-1.5" />
                kubectl
              </TabsTrigger>
              <TabsTrigger
                value="pod-exec"
                className="text-xs"
                disabled={!namespace || !pod}
              >
                <TerminalIcon className="h-3 w-3 mr-1.5" />
                Pod Exec
              </TabsTrigger>
            </TabsList>
            {filteredHistory.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearHistory}
                className="h-7 px-2 text-xs text-muted-foreground"
              >
                <X className="h-3 w-3 mr-1" />
                Clear
              </Button>
            )}
          </div>
        </Tabs>
      </div>

      {/* Terminal output */}
      <ScrollArea className="flex-1">
        <div ref={scrollRef} className="p-3 font-mono text-xs space-y-3">
          {filteredHistory.length === 0 ? (
            <div className="text-muted-foreground">
              {activeTab === 'kubectl' ? (
                <p>Enter a kubectl command (e.g., kubectl get pods -A)</p>
              ) : namespace && pod ? (
                <p>
                  Execute commands in pod: <span className="text-primary">{pod}</span>
                  {container && <span className="text-muted-foreground"> ({container})</span>}
                </p>
              ) : (
                <p>Select a pod to execute commands</p>
              )}
            </div>
          ) : (
            filteredHistory.map((result) => (
              <div key={result.id} className="space-y-1">
                {/* Command */}
                <div className="flex items-center gap-2">
                  <span className="text-primary">$</span>
                  <span className="text-foreground">{result.command}</span>
                </div>

                {/* Output */}
                {result.stdout && (
                  <pre className="text-foreground whitespace-pre-wrap break-all pl-4">
                    {result.stdout}
                  </pre>
                )}
                {result.stderr && (
                  <pre className="text-destructive whitespace-pre-wrap break-all pl-4">
                    {result.stderr}
                  </pre>
                )}

                {/* Exit code indicator */}
                <div className="flex items-center gap-2 pl-4">
                  <span
                    className={cn(
                      'text-[10px]',
                      result.exitCode === 0 ? 'text-success' : 'text-destructive'
                    )}
                  >
                    exit: {result.exitCode}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {result.timestamp.toLocaleTimeString()}
                  </span>
                </div>
              </div>
            ))
          )}

          {/* Executing indicator */}
          {isExecuting && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" />
              <span>Executing...</span>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input */}
      <form onSubmit={handleSubmit} className="border-t border-border p-2">
        <div className="flex items-center gap-2">
          <span className="text-primary font-mono text-sm">$</span>
          <Input
            ref={inputRef}
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              activeTab === 'kubectl'
                ? 'kubectl get pods -A'
                : 'ls -la'
            }
            disabled={isExecuting || (activeTab === 'pod-exec' && (!namespace || !pod))}
            className="flex-1 h-8 font-mono text-sm bg-transparent border-0 focus-visible:ring-0 px-0"
          />
        </div>
      </form>
    </div>
  )
}
