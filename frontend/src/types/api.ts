export interface LoginResponse {
  access_token: string
  token_type: string
  session_id: string
}

export interface NamespaceInfo {
  name: string
  status: string
  age: string
}

export interface PodInfo {
  name: string
  namespace: string
  status: string
  ready: string
  restarts: number
  age: string
  containers: string[]
}

export interface ClusterInfo {
  cluster_info: string
  node_count: number
  nodes: Array<{
    name: string
    status: string
    version: string
    os?: string
    kernel?: string
  }>
}

export interface LogResponse {
  logs: string
  pod: string
  namespace: string
  container?: string
}

export interface LogLine {
  timestamp: string
  content: string
  raw_line: string
}

export interface PaginatedLogResponse {
  logs: LogLine[]
  oldest_timestamp: string | null
  newest_timestamp: string | null
  has_more: boolean
  pod: string
  namespace: string
  container?: string
}

export interface PodExecRequest {
  namespace: string
  pod: string
  container?: string
  command: string
}

export interface PodExecResponse {
  stdout: string
  stderr: string
  exit_code: number
  executed_command: string
}

export interface CommandHistory {
  id: string
  command: string
  response: PodExecResponse
  timestamp: Date
}