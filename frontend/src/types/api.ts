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

// Services
export interface ServicePort {
  name?: string
  protocol: string
  port: number
  targetPort: string
  nodePort?: number
}

export interface ServiceInfo {
  name: string
  namespace: string
  type: string
  cluster_ip: string
  external_ip?: string
  ports: ServicePort[]
  selector: Record<string, string>
  age: string
}

// Deployments
export interface DeploymentInfo {
  name: string
  namespace: string
  replicas: number
  ready_replicas: number
  available_replicas: number
  updated_replicas: number
  strategy: string
  images: string[]
  selector: Record<string, string>
  age: string
}

// ConfigMaps
export interface ConfigMapInfo {
  name: string
  namespace: string
  data_count: number
  data_keys: string[]
  age: string
}

export interface ConfigMapDetail {
  name: string
  namespace: string
  data: Record<string, string>
  age: string
}

// Secrets
export interface SecretInfo {
  name: string
  namespace: string
  type: string
  data_count: number
  data_keys: string[]
  age: string
}

// Events
export interface EventInfo {
  name: string
  namespace: string
  type: string
  reason: string
  message: string
  involved_object: string
  count: number
  first_timestamp?: string
  last_timestamp?: string
}

// Nodes
export interface NodeCondition {
  type: string
  status: string
  reason?: string
  message?: string
}

export interface NodeResource {
  cpu: string
  memory: string
  pods: string
}

export interface NodeInfo {
  name: string
  status: string
  roles: string[]
  version: string
  os: string
  kernel: string
  container_runtime: string
  architecture: string
  internal_ip?: string
  external_ip?: string
  conditions: NodeCondition[]
  capacity: NodeResource
  allocatable: NodeResource
  age: string
}

// Pod Detail
export interface ContainerStatus {
  name: string
  image: string
  ready: boolean
  restart_count: number
  state: string
  state_reason?: string
  started_at?: string
}

export interface PodDetail {
  name: string
  namespace: string
  status: string
  phase: string
  host_ip?: string
  pod_ip?: string
  qos_class: string
  node_name?: string
  service_account: string
  containers: ContainerStatus[]
  labels: Record<string, string>
  annotations: Record<string, string>
  conditions: Record<string, any>[]
  age: string
}

// Command execution response
export interface CommandExecuteResponse {
  stdout: string
  stderr: string
  exit_status: number
}