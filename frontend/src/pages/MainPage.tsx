import { useState, useEffect, useRef } from 'react'
import { Header } from '@/components/layout/Header'
import { Sidebar } from '@/components/layout/Sidebar'
import { LogViewer } from '@/components/k8s/LogViewer'
import { Terminal } from '@/components/k8s/Terminal'
import { cn } from '@/lib/utils'

export function MainPage() {
  const [selectedNamespace, setSelectedNamespace] = useState<string | null>(null)
  const [selectedPod, setSelectedPod] = useState<string | null>(null)
  const [selectedContainer, setSelectedContainer] = useState<string | null>(null)
  const [containers, setContainers] = useState<string[]>([])
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // Terminal height (percentage from bottom)
  const [terminalHeight, setTerminalHeight] = useState(250)
  const [isResizing, setIsResizing] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  // Resize handler
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing || !containerRef.current) return
      const containerRect = containerRef.current.getBoundingClientRect()
      const newHeight = containerRect.bottom - e.clientY
      if (newHeight >= 100 && newHeight <= containerRect.height - 200) {
        setTerminalHeight(newHeight)
      }
    }

    const handleMouseUp = () => {
      setIsResizing(false)
    }

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = 'row-resize'
      document.body.style.userSelect = 'none'
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [isResizing])

  const handleSelectNamespace = (namespace: string) => {
    setSelectedNamespace(namespace)
    setSelectedPod(null)
    setSelectedContainer(null)
    setContainers([])
  }

  const handleSelectPod = (pod: string, podContainers: string[]) => {
    setSelectedPod(pod)
    setContainers(podContainers)
    if (podContainers.length > 0) {
      setSelectedContainer(podContainers[0])
    } else {
      setSelectedContainer(null)
    }
  }

  const handleSelectContainer = (container: string) => {
    setSelectedContainer(container)
  }

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      <Header />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          selectedNamespace={selectedNamespace}
          selectedPod={selectedPod}
          selectedContainer={selectedContainer}
          onSelectNamespace={handleSelectNamespace}
          onSelectPod={handleSelectPod}
          onSelectContainer={handleSelectContainer}
          isCollapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        />

        <div ref={containerRef} className="flex-1 flex flex-col overflow-hidden">
          {/* Log viewer */}
          <div className="flex-1 min-h-0 p-4 pb-0">
            <LogViewer
              namespace={selectedNamespace}
              pod={selectedPod}
              container={selectedContainer}
            />
          </div>

          {/* Resize handle */}
          <div
            className={cn(
              'h-2 flex items-center justify-center cursor-row-resize group',
              'hover:bg-primary/10 transition-colors',
              isResizing && 'bg-primary/10'
            )}
            onMouseDown={() => setIsResizing(true)}
          >
            <div className={cn(
              'w-16 h-1 rounded-full bg-border group-hover:bg-primary/50 transition-colors',
              isResizing && 'bg-primary/50'
            )} />
          </div>

          {/* Terminal */}
          <div className="p-4 pt-0" style={{ height: `${terminalHeight}px` }}>
            <Terminal
              namespace={selectedNamespace}
              pod={selectedPod}
              container={selectedContainer}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
