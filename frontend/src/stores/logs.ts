import { create } from 'zustand'

export interface LogLine {
  timestamp: string
  content: string
  raw_line: string
}

interface LogsState {
  // State
  logs: LogLine[]
  oldestTimestamp: string | null
  newestTimestamp: string | null
  isLoadingMore: boolean
  isLoadingNewer: boolean
  hasMoreOlder: boolean
  currentPod: string | null
  currentNamespace: string | null

  // Actions
  setInitialLogs: (logs: LogLine[], hasMore: boolean) => void
  appendNewLogs: (logs: LogLine[]) => void
  prependOlderLogs: (logs: LogLine[], hasMore: boolean) => void
  setLoadingMore: (loading: boolean) => void
  setLoadingNewer: (loading: boolean) => void
  setPodContext: (namespace: string, pod: string) => void
  clearLogs: () => void
}

const MAX_LOG_LINES = 10000

export const useLogsStore = create<LogsState>()((set, get) => ({
  // Initial state
  logs: [],
  oldestTimestamp: null,
  newestTimestamp: null,
  isLoadingMore: false,
  isLoadingNewer: false,
  hasMoreOlder: true,
  currentPod: null,
  currentNamespace: null,

  // Set initial logs (called on first load)
  setInitialLogs: (logs, hasMore) => {
    if (logs.length === 0) {
      set({
        logs: [],
        oldestTimestamp: null,
        newestTimestamp: null,
        hasMoreOlder: false,
      })
      return
    }

    set({
      logs,
      oldestTimestamp: logs[0]?.timestamp || null,
      newestTimestamp: logs[logs.length - 1]?.timestamp || null,
      hasMoreOlder: hasMore,
    })
  },

  // Append new logs to the bottom (for polling new logs)
  appendNewLogs: (newLogs) => {
    if (newLogs.length === 0) return

    const { logs, newestTimestamp } = get()

    // Filter out duplicates based on timestamp
    const filteredNewLogs = newestTimestamp
      ? newLogs.filter(log => log.timestamp > newestTimestamp)
      : newLogs

    if (filteredNewLogs.length === 0) return

    let updatedLogs = [...logs, ...filteredNewLogs]

    // Trim from the beginning if we exceed max lines
    if (updatedLogs.length > MAX_LOG_LINES) {
      updatedLogs = updatedLogs.slice(-MAX_LOG_LINES)
    }

    set({
      logs: updatedLogs,
      oldestTimestamp: updatedLogs[0]?.timestamp || null,
      newestTimestamp: updatedLogs[updatedLogs.length - 1]?.timestamp || null,
    })
  },

  // Prepend older logs to the top (for infinite scroll up)
  prependOlderLogs: (olderLogs, hasMore) => {
    if (olderLogs.length === 0) {
      set({ hasMoreOlder: false })
      return
    }

    const { logs, oldestTimestamp } = get()

    // Filter out duplicates based on timestamp
    const filteredOlderLogs = oldestTimestamp
      ? olderLogs.filter(log => log.timestamp < oldestTimestamp)
      : olderLogs

    if (filteredOlderLogs.length === 0) {
      set({ hasMoreOlder: hasMore })
      return
    }

    let updatedLogs = [...filteredOlderLogs, ...logs]

    // Trim from the end if we exceed max lines
    if (updatedLogs.length > MAX_LOG_LINES) {
      updatedLogs = updatedLogs.slice(0, MAX_LOG_LINES)
    }

    set({
      logs: updatedLogs,
      oldestTimestamp: updatedLogs[0]?.timestamp || null,
      newestTimestamp: updatedLogs[updatedLogs.length - 1]?.timestamp || null,
      hasMoreOlder: hasMore,
    })
  },

  setLoadingMore: (loading) => set({ isLoadingMore: loading }),
  setLoadingNewer: (loading) => set({ isLoadingNewer: loading }),

  // Set current pod context (for detecting pod changes)
  setPodContext: (namespace, pod) => {
    const { currentPod, currentNamespace } = get()

    // If pod changed, clear logs
    if (currentPod !== pod || currentNamespace !== namespace) {
      set({
        currentPod: pod,
        currentNamespace: namespace,
        logs: [],
        oldestTimestamp: null,
        newestTimestamp: null,
        hasMoreOlder: true,
      })
    }
  },

  // Clear all logs
  clearLogs: () => set({
    logs: [],
    oldestTimestamp: null,
    newestTimestamp: null,
    hasMoreOlder: true,
    isLoadingMore: false,
    isLoadingNewer: false,
  }),
}))
