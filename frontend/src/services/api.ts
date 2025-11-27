import axios, { AxiosInstance } from 'axios'
import { useAuthStore } from '@/stores/auth'
import type { LoginResponse, NamespaceInfo, PodInfo, ClusterInfo, LogResponse, PaginatedLogResponse, PodExecRequest, PodExecResponse } from '@/types/api'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'

class ApiClient {
  private client: AxiosInstance

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
    })

    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        const token = useAuthStore.getState().token
        if (token) {
          config.headers.Authorization = `Bearer ${token}`
        }
        return config
      },
      (error) => Promise.reject(error)
    )

    // Response interceptor - return data directly
    this.client.interceptors.response.use(
      (response) => response.data,
      async (error) => {
        if (error.response?.status === 401) {
          useAuthStore.getState().clearAuth()
          window.location.href = '/login'
        }
        return Promise.reject(error)
      }
    )
  }

  auth = {
    login: (data: {
      hostname: string
      port: number
      username: string
      password?: string
      private_key?: string
      remember_me: boolean
    }) => this.client.post<any, LoginResponse>('/auth/login', data),

    logout: () => {
      const sessionId = useAuthStore.getState().sessionId
      return this.client.post('/auth/logout', { session_id: sessionId })
    },

    status: () => {
      const sessionId = useAuthStore.getState().sessionId
      return this.client.get(`/auth/status?session_id=${sessionId}`)
    },
  }

  kubernetes = {
    getNamespaces: () => {
      const sessionId = useAuthStore.getState().sessionId
      return this.client.get<any, NamespaceInfo[]>(`/k8s/namespaces?session_id=${sessionId}`)
    },

    getPods: (namespace = 'default') => {
      const sessionId = useAuthStore.getState().sessionId
      return this.client.get<any, PodInfo[]>(`/k8s/pods?session_id=${sessionId}&namespace=${namespace}`)
    },

    getPodLogs: (namespace: string, pod: string, container?: string, tail = 100) => {
      const sessionId = useAuthStore.getState().sessionId
      const params = new URLSearchParams({
        session_id: sessionId!,
        namespace,
        pod,
        tail: tail.toString(),
      })
      if (container) params.append('container', container)
      return this.client.get<any, LogResponse>(`/k8s/logs?${params}`)
    },

    getClusterInfo: () => {
      const sessionId = useAuthStore.getState().sessionId
      return this.client.get<any, ClusterInfo>(`/k8s/cluster-info?session_id=${sessionId}`)
    },

    executeCommand: (command: string) => {
      const sessionId = useAuthStore.getState().sessionId
      return this.client.post('/k8s/execute', { session_id: sessionId, command })
    },

    // Paginated logs API for infinite scroll
    getPodLogsPaginated: (
      namespace: string,
      pod: string,
      options: {
        container?: string
        sinceTime?: string
        tail?: number
      } = {}
    ) => {
      const sessionId = useAuthStore.getState().sessionId
      const params = new URLSearchParams({
        session_id: sessionId!,
        namespace,
        pod,
        timestamps: 'true',
      })
      if (options.container) params.append('container', options.container)
      if (options.sinceTime) params.append('since_time', options.sinceTime)
      if (options.tail) params.append('tail', options.tail.toString())
      return this.client.get<any, PaginatedLogResponse>(`/k8s/logs/paginated?${params}`)
    },

    // Get older logs for infinite scroll up
    getOlderLogs: (
      namespace: string,
      pod: string,
      beforeTime: string,
      options: {
        container?: string
        limit?: number
      } = {}
    ) => {
      const sessionId = useAuthStore.getState().sessionId
      const params = new URLSearchParams({
        session_id: sessionId!,
        namespace,
        pod,
        before_time: beforeTime,
      })
      if (options.container) params.append('container', options.container)
      if (options.limit) params.append('limit', options.limit.toString())
      return this.client.get<any, PaginatedLogResponse>(`/k8s/logs/older?${params}`)
    },

    // Execute command inside a pod
    executePodCommand: (request: PodExecRequest) => {
      const sessionId = useAuthStore.getState().sessionId
      return this.client.post<any, PodExecResponse>('/k8s/pod-exec', {
        session_id: sessionId,
        ...request,
      })
    },
  }
}

export const api = new ApiClient()