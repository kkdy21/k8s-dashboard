"""Kubernetes API endpoints"""
from fastapi import APIRouter, HTTPException, Query
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime
import json
import re
import logging

from ..services import ssh_manager_instance as ssh_manager

logger = logging.getLogger(__name__)

router = APIRouter()

class NamespaceInfo(BaseModel):
    name: str
    status: str
    age: str

class PodInfo(BaseModel):
    name: str
    namespace: str
    status: str
    ready: str
    restarts: int
    age: str
    containers: List[str]

class CommandRequest(BaseModel):
    session_id: str
    command: str

class ClusterInfo(BaseModel):
    cluster_info: str
    node_count: int
    nodes: List[dict]


class LogLine(BaseModel):
    timestamp: str
    content: str
    raw_line: str


class PaginatedLogResponse(BaseModel):
    logs: List[LogLine]
    oldest_timestamp: Optional[str]
    newest_timestamp: Optional[str]
    has_more: bool
    pod: str
    namespace: str
    container: Optional[str]


class PodExecRequest(BaseModel):
    session_id: str
    namespace: str
    pod: str
    container: Optional[str] = None
    command: str


class PodExecResponse(BaseModel):
    stdout: str
    stderr: str
    exit_code: int
    executed_command: str


# Security: blocked patterns for command injection prevention
BLOCKED_PATTERNS = [
    r'\$\(',          # Command substitution $(...)
    r'`',             # Backtick command substitution
    r'\|',            # Pipe
    r';',             # Command separator
    r'&&',            # AND operator
    r'\|\|',          # OR operator
    r'>>',            # Append redirect
    r'>',             # Redirect
    r'<',             # Input redirect
    r'\n',            # Newline
]

# Security: blocked dangerous commands
BLOCKED_COMMANDS = [
    'rm', 'rmdir', 'dd', 'mkfs', 'fdisk',
    'shutdown', 'reboot', 'halt', 'poweroff',
    'kill', 'killall', 'pkill',
    'chmod', 'chown', 'chgrp',
    'passwd', 'useradd', 'userdel', 'usermod',
    'mount', 'umount',
    'iptables', 'firewall-cmd',
    'systemctl', 'service',
]


def sanitize_command(command: str) -> str:
    """
    Validate and sanitize command for security
    """
    if not command or not command.strip():
        raise HTTPException(status_code=400, detail="Empty command")

    command = command.strip()

    # Check command length
    if len(command) > 1000:
        raise HTTPException(status_code=400, detail="Command too long (max 1000 chars)")

    # Check for blocked patterns
    for pattern in BLOCKED_PATTERNS:
        if re.search(pattern, command):
            raise HTTPException(
                status_code=400,
                detail=f"Command contains blocked pattern for security reasons"
            )

    # Check for blocked commands
    first_word = command.split()[0] if command.split() else ""
    if first_word in BLOCKED_COMMANDS:
        raise HTTPException(
            status_code=400,
            detail=f"Command '{first_word}' is not allowed for security reasons"
        )

    return command


def parse_log_line(line: str) -> Optional[LogLine]:
    """
    Parse a log line with timestamp format: 2024-01-01T00:00:00.000000000Z content
    """
    if not line.strip():
        return None

    # RFC3339Nano format: 2024-01-01T00:00:00.000000000Z
    timestamp_pattern = r'^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z)\s(.*)$'
    match = re.match(timestamp_pattern, line)

    if match:
        return LogLine(
            timestamp=match.group(1),
            content=match.group(2),
            raw_line=line
        )
    else:
        # If no timestamp, use current time
        return LogLine(
            timestamp=datetime.utcnow().isoformat() + "Z",
            content=line,
            raw_line=line
        )

@router.get("/namespaces", response_model=List[NamespaceInfo])
async def get_namespaces(session_id: str = Query(...)):
    """Get all Kubernetes namespaces"""
    # First check if kubectl is available
    check_result = ssh_manager.execute_command(
        session_id,
        "which kubectl || echo 'kubectl not found'"
    )

    if not check_result["success"]:
        raise HTTPException(status_code=500, detail=check_result.get("error"))

    if "kubectl not found" in check_result["stdout"]:
        # Try using full path or check common locations
        result = ssh_manager.execute_command(
            session_id,
            "/usr/local/bin/kubectl get namespaces -o json || /usr/bin/kubectl get namespaces -o json || kubectl get namespaces -o json"
        )
    else:
        result = ssh_manager.execute_command(
            session_id,
            "kubectl get namespaces -o json"
        )

    if not result["success"]:
        raise HTTPException(status_code=500, detail=result.get("error"))

    # Check if there's an error in stderr
    if result.get("stderr"):
        # If kubectl isn't configured or can't connect to cluster
        if "error" in result["stderr"].lower() or "unable" in result["stderr"].lower():
            raise HTTPException(
                status_code=500,
                detail=f"kubectl error: {result['stderr']}"
            )

    # Check if stdout is empty
    if not result.get("stdout"):
        raise HTTPException(
            status_code=500,
            detail="Empty response from kubectl. Please check if kubectl is configured correctly."
        )

    try:
        data = json.loads(result["stdout"])
    except json.JSONDecodeError as e:
        # Log the actual output for debugging
        import logging
        logging.error(f"Failed to parse kubectl output: {result['stdout'][:500]}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to parse kubectl output: {str(e)}. Output: {result['stdout'][:200]}"
        )

    namespaces = []

    for item in data.get("items", []):
        namespaces.append(NamespaceInfo(
            name=item["metadata"]["name"],
            status=item["status"]["phase"],
            age=item["metadata"].get("creationTimestamp", "")
        ))

    return namespaces

@router.get("/pods", response_model=List[PodInfo])
async def get_pods(
    session_id: str = Query(...),
    namespace: str = Query("default")
):
    """Get pods in a namespace"""
    result = ssh_manager.execute_command(
        session_id,
        f"kubectl get pods -n {namespace} -o json"
    )

    if not result["success"]:
        raise HTTPException(status_code=500, detail=result.get("error"))

    # Check if there's an error in stderr
    if result.get("stderr"):
        if "error" in result["stderr"].lower() or "unable" in result["stderr"].lower():
            raise HTTPException(
                status_code=500,
                detail=f"kubectl error: {result['stderr']}"
            )

    # Check if stdout is empty
    if not result.get("stdout"):
        raise HTTPException(
            status_code=500,
            detail="Empty response from kubectl. Please check if kubectl is configured correctly."
        )

    try:
        data = json.loads(result["stdout"])
    except json.JSONDecodeError as e:
        import logging
        logging.error(f"Failed to parse kubectl output: {result['stdout'][:500]}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to parse kubectl output: {str(e)}. Output: {result['stdout'][:200]}"
        )

    pods = []

    for item in data.get("items", []):
        status = item["status"]
        container_statuses = status.get("containerStatuses", [])

        containers_ready = sum(1 for c in container_statuses if c.get("ready", False))
        total_containers = len(container_statuses)

        containers = [c["name"] for c in item["spec"].get("containers", [])]
        restarts = sum(c.get("restartCount", 0) for c in container_statuses)

        pods.append(PodInfo(
            name=item["metadata"]["name"],
            namespace=item["metadata"]["namespace"],
            status=status.get("phase", "Unknown"),
            ready=f"{containers_ready}/{total_containers}",
            restarts=restarts,
            age=item["metadata"].get("creationTimestamp", ""),
            containers=containers
        ))

    return pods

@router.get("/logs")
async def get_pod_logs(
    session_id: str = Query(...),
    namespace: str = Query(...),
    pod: str = Query(...),
    container: Optional[str] = Query(None),
    tail: int = Query(100)
):
    """Get pod logs"""
    cmd = f"kubectl logs -n {namespace} {pod}"
    if container:
        cmd += f" -c {container}"
    cmd += f" --tail={tail}"

    result = ssh_manager.execute_command(session_id, cmd)

    if not result["success"]:
        raise HTTPException(status_code=500, detail=result.get("error"))

    return {
        "logs": result["stdout"],
        "pod": pod,
        "namespace": namespace,
        "container": container
    }


@router.get("/logs/paginated", response_model=PaginatedLogResponse)
async def get_pod_logs_paginated(
    session_id: str = Query(...),
    namespace: str = Query(...),
    pod: str = Query(...),
    container: Optional[str] = Query(None),
    since_time: Optional[str] = Query(None, description="RFC3339 timestamp to get logs after"),
    tail: int = Query(100, description="Number of lines to fetch"),
    timestamps: bool = Query(True, description="Include timestamps in log lines")
):
    """
    Get pod logs with pagination support using timestamps.

    - Initial load: returns last `tail` lines with timestamps
    - Polling for new logs: use `since_time` parameter with newest_timestamp from previous response
    - Loading older logs: handled by client keeping track of oldest_timestamp
    """
    cmd = f"kubectl logs -n {namespace} {pod}"
    if container:
        cmd += f" -c {container}"

    if timestamps:
        cmd += " --timestamps"

    if since_time:
        # Get logs since specific time (for polling new logs)
        cmd += f" --since-time={since_time}"
    else:
        # Initial load: get last N lines
        cmd += f" --tail={tail}"

    result = ssh_manager.execute_command(session_id, cmd)

    if not result["success"]:
        raise HTTPException(status_code=500, detail=result.get("error"))

    # Parse log lines
    raw_logs = result["stdout"]
    lines = raw_logs.split('\n') if raw_logs else []

    log_entries: List[LogLine] = []
    for line in lines:
        parsed = parse_log_line(line)
        if parsed:
            log_entries.append(parsed)

    # Determine timestamps for pagination
    oldest_timestamp = log_entries[0].timestamp if log_entries else None
    newest_timestamp = log_entries[-1].timestamp if log_entries else None

    # Determine if there might be more older logs
    # If we got exactly `tail` lines, there's likely more
    has_more = len(log_entries) >= tail if not since_time else False

    return PaginatedLogResponse(
        logs=log_entries,
        oldest_timestamp=oldest_timestamp,
        newest_timestamp=newest_timestamp,
        has_more=has_more,
        pod=pod,
        namespace=namespace,
        container=container
    )


@router.get("/logs/older", response_model=PaginatedLogResponse)
async def get_older_logs(
    session_id: str = Query(...),
    namespace: str = Query(...),
    pod: str = Query(...),
    container: Optional[str] = Query(None),
    before_time: str = Query(..., description="RFC3339 timestamp to get logs before"),
    limit: int = Query(100, description="Number of lines to fetch")
):
    """
    Get older logs before a specific timestamp.
    This fetches all logs and filters to return only those before the specified time.
    """
    # Get all logs with timestamps (limited to a reasonable amount)
    cmd = f"kubectl logs -n {namespace} {pod}"
    if container:
        cmd += f" -c {container}"
    cmd += " --timestamps"

    result = ssh_manager.execute_command(session_id, cmd)

    if not result["success"]:
        raise HTTPException(status_code=500, detail=result.get("error"))

    # Parse and filter logs
    raw_logs = result["stdout"]
    lines = raw_logs.split('\n') if raw_logs else []

    all_entries: List[LogLine] = []
    for line in lines:
        parsed = parse_log_line(line)
        if parsed:
            all_entries.append(parsed)

    # Filter logs that are before the specified timestamp
    filtered_entries = [
        entry for entry in all_entries
        if entry.timestamp < before_time
    ]

    # Get the last `limit` entries (most recent before the cutoff)
    if len(filtered_entries) > limit:
        filtered_entries = filtered_entries[-limit:]
        has_more = True
    else:
        has_more = False

    oldest_timestamp = filtered_entries[0].timestamp if filtered_entries else None
    newest_timestamp = filtered_entries[-1].timestamp if filtered_entries else None

    return PaginatedLogResponse(
        logs=filtered_entries,
        oldest_timestamp=oldest_timestamp,
        newest_timestamp=newest_timestamp,
        has_more=has_more,
        pod=pod,
        namespace=namespace,
        container=container
    )


@router.post("/pod-exec", response_model=PodExecResponse)
async def execute_pod_command(request: PodExecRequest):
    """
    Execute a command inside a pod using kubectl exec.

    Security: Commands are sanitized to prevent injection attacks.
    Dangerous commands (rm, kill, etc.) are blocked.
    """
    # Sanitize the command for security
    sanitized_command = sanitize_command(request.command)

    # Build kubectl exec command
    cmd = f"kubectl exec {request.pod} -n {request.namespace}"
    if request.container:
        cmd += f" -c {request.container}"
    cmd += f" -- {sanitized_command}"

    logger.info(f"Executing pod command: {cmd}")

    result = ssh_manager.execute_command(request.session_id, cmd)

    return PodExecResponse(
        stdout=result.get("stdout", ""),
        stderr=result.get("stderr", ""),
        exit_code=result.get("exit_status", -1),
        executed_command=sanitized_command
    )


@router.post("/execute")
async def execute_command(request: CommandRequest):
    """Execute kubectl command"""
    if not request.command.startswith("kubectl"):
        raise HTTPException(
            status_code=400,
            detail="Only kubectl commands are allowed"
        )

    result = ssh_manager.execute_command(request.session_id, request.command)

    if not result["success"]:
        raise HTTPException(status_code=500, detail=result.get("error"))

    return {
        "stdout": result["stdout"],
        "stderr": result["stderr"],
        "exit_status": result["exit_status"]
    }

@router.get("/cluster-info", response_model=ClusterInfo)
async def get_cluster_info(session_id: str = Query(...)):
    """Get cluster information"""
    # Get cluster info
    info_result = ssh_manager.execute_command(
        session_id,
        "kubectl cluster-info"
    )

    if not info_result["success"]:
        raise HTTPException(status_code=500, detail=info_result.get("error"))

    # Check for errors in stderr
    if info_result.get("stderr"):
        if "error" in info_result["stderr"].lower() or "unable" in info_result["stderr"].lower():
            raise HTTPException(
                status_code=500,
                detail=f"kubectl error: {info_result['stderr']}"
            )

    # Get nodes
    nodes_result = ssh_manager.execute_command(
        session_id,
        "kubectl get nodes -o json"
    )

    nodes = []
    if nodes_result["success"] and nodes_result.get("stdout"):
        try:
            nodes_data = json.loads(nodes_result["stdout"])
            for node in nodes_data.get("items", []):
                node_info = {
                    "name": node["metadata"]["name"],
                    "status": "Ready" if any(
                        c["type"] == "Ready" and c["status"] == "True"
                        for c in node["status"]["conditions"]
                    ) else "NotReady",
                    "version": node["status"]["nodeInfo"]["kubeletVersion"],
                    "os": node["status"]["nodeInfo"]["osImage"],
                    "kernel": node["status"]["nodeInfo"]["kernelVersion"]
                }
                nodes.append(node_info)
        except json.JSONDecodeError:
            # If we can't parse nodes, continue without them
            pass

    return ClusterInfo(
        cluster_info=info_result.get("stdout", "No cluster info available"),
        node_count=len(nodes),
        nodes=nodes
    )


# ============== Services API ==============

class ServicePort(BaseModel):
    name: Optional[str]
    protocol: str
    port: int
    targetPort: str
    nodePort: Optional[int] = None

class ServiceInfo(BaseModel):
    name: str
    namespace: str
    type: str
    cluster_ip: str
    external_ip: Optional[str]
    ports: List[ServicePort]
    selector: dict
    age: str

@router.get("/services", response_model=List[ServiceInfo])
async def get_services(
    session_id: str = Query(...),
    namespace: str = Query("default")
):
    """Get services in a namespace"""
    result = ssh_manager.execute_command(
        session_id,
        f"kubectl get services -n {namespace} -o json"
    )

    if not result["success"]:
        raise HTTPException(status_code=500, detail=result.get("error"))

    if not result.get("stdout"):
        return []

    try:
        data = json.loads(result["stdout"])
    except json.JSONDecodeError as e:
        raise HTTPException(status_code=500, detail=f"Failed to parse kubectl output: {str(e)}")

    services = []
    for item in data.get("items", []):
        spec = item.get("spec", {})
        ports = []
        for port in spec.get("ports", []):
            ports.append(ServicePort(
                name=port.get("name"),
                protocol=port.get("protocol", "TCP"),
                port=port.get("port", 0),
                targetPort=str(port.get("targetPort", "")),
                nodePort=port.get("nodePort")
            ))

        external_ips = spec.get("externalIPs", [])
        external_ip = external_ips[0] if external_ips else None

        # For LoadBalancer type, check status.loadBalancer.ingress
        if spec.get("type") == "LoadBalancer":
            ingress = item.get("status", {}).get("loadBalancer", {}).get("ingress", [])
            if ingress:
                external_ip = ingress[0].get("ip") or ingress[0].get("hostname")

        services.append(ServiceInfo(
            name=item["metadata"]["name"],
            namespace=item["metadata"]["namespace"],
            type=spec.get("type", "ClusterIP"),
            cluster_ip=spec.get("clusterIP", "None"),
            external_ip=external_ip,
            ports=ports,
            selector=spec.get("selector", {}),
            age=item["metadata"].get("creationTimestamp", "")
        ))

    return services


# ============== Deployments API ==============

class DeploymentInfo(BaseModel):
    name: str
    namespace: str
    replicas: int
    ready_replicas: int
    available_replicas: int
    updated_replicas: int
    strategy: str
    images: List[str]
    selector: dict
    age: str

@router.get("/deployments", response_model=List[DeploymentInfo])
async def get_deployments(
    session_id: str = Query(...),
    namespace: str = Query("default")
):
    """Get deployments in a namespace"""
    result = ssh_manager.execute_command(
        session_id,
        f"kubectl get deployments -n {namespace} -o json"
    )

    if not result["success"]:
        raise HTTPException(status_code=500, detail=result.get("error"))

    if not result.get("stdout"):
        return []

    try:
        data = json.loads(result["stdout"])
    except json.JSONDecodeError as e:
        raise HTTPException(status_code=500, detail=f"Failed to parse kubectl output: {str(e)}")

    deployments = []
    for item in data.get("items", []):
        spec = item.get("spec", {})
        status = item.get("status", {})

        # Get container images
        images = []
        for container in spec.get("template", {}).get("spec", {}).get("containers", []):
            images.append(container.get("image", ""))

        deployments.append(DeploymentInfo(
            name=item["metadata"]["name"],
            namespace=item["metadata"]["namespace"],
            replicas=spec.get("replicas", 0),
            ready_replicas=status.get("readyReplicas", 0),
            available_replicas=status.get("availableReplicas", 0),
            updated_replicas=status.get("updatedReplicas", 0),
            strategy=spec.get("strategy", {}).get("type", "RollingUpdate"),
            images=images,
            selector=spec.get("selector", {}).get("matchLabels", {}),
            age=item["metadata"].get("creationTimestamp", "")
        ))

    return deployments


class ScaleRequest(BaseModel):
    session_id: str
    namespace: str
    deployment: str
    replicas: int

@router.post("/deployments/scale")
async def scale_deployment(request: ScaleRequest):
    """Scale a deployment"""
    if request.replicas < 0 or request.replicas > 100:
        raise HTTPException(status_code=400, detail="Replicas must be between 0 and 100")

    result = ssh_manager.execute_command(
        request.session_id,
        f"kubectl scale deployment {request.deployment} -n {request.namespace} --replicas={request.replicas}"
    )

    if not result["success"]:
        raise HTTPException(status_code=500, detail=result.get("error"))

    return {"success": True, "message": f"Deployment {request.deployment} scaled to {request.replicas} replicas"}


class RestartRequest(BaseModel):
    session_id: str
    namespace: str
    deployment: str

@router.post("/deployments/restart")
async def restart_deployment(request: RestartRequest):
    """Restart a deployment (rolling restart)"""
    result = ssh_manager.execute_command(
        request.session_id,
        f"kubectl rollout restart deployment {request.deployment} -n {request.namespace}"
    )

    if not result["success"]:
        raise HTTPException(status_code=500, detail=result.get("error"))

    return {"success": True, "message": f"Deployment {request.deployment} restart initiated"}


# ============== ConfigMaps API ==============

class ConfigMapInfo(BaseModel):
    name: str
    namespace: str
    data_count: int
    data_keys: List[str]
    age: str

class ConfigMapDetail(BaseModel):
    name: str
    namespace: str
    data: dict
    age: str

@router.get("/configmaps", response_model=List[ConfigMapInfo])
async def get_configmaps(
    session_id: str = Query(...),
    namespace: str = Query("default")
):
    """Get configmaps in a namespace"""
    result = ssh_manager.execute_command(
        session_id,
        f"kubectl get configmaps -n {namespace} -o json"
    )

    if not result["success"]:
        raise HTTPException(status_code=500, detail=result.get("error"))

    if not result.get("stdout"):
        return []

    try:
        data = json.loads(result["stdout"])
    except json.JSONDecodeError as e:
        raise HTTPException(status_code=500, detail=f"Failed to parse kubectl output: {str(e)}")

    configmaps = []
    for item in data.get("items", []):
        data_dict = item.get("data", {})
        configmaps.append(ConfigMapInfo(
            name=item["metadata"]["name"],
            namespace=item["metadata"]["namespace"],
            data_count=len(data_dict),
            data_keys=list(data_dict.keys()),
            age=item["metadata"].get("creationTimestamp", "")
        ))

    return configmaps


@router.get("/configmaps/{name}", response_model=ConfigMapDetail)
async def get_configmap_detail(
    name: str,
    session_id: str = Query(...),
    namespace: str = Query("default")
):
    """Get configmap details"""
    result = ssh_manager.execute_command(
        session_id,
        f"kubectl get configmap {name} -n {namespace} -o json"
    )

    if not result["success"]:
        raise HTTPException(status_code=500, detail=result.get("error"))

    if not result.get("stdout"):
        raise HTTPException(status_code=404, detail=f"ConfigMap {name} not found")

    try:
        item = json.loads(result["stdout"])
    except json.JSONDecodeError as e:
        raise HTTPException(status_code=500, detail=f"Failed to parse kubectl output: {str(e)}")

    return ConfigMapDetail(
        name=item["metadata"]["name"],
        namespace=item["metadata"]["namespace"],
        data=item.get("data", {}),
        age=item["metadata"].get("creationTimestamp", "")
    )


# ============== Secrets API ==============

class SecretInfo(BaseModel):
    name: str
    namespace: str
    type: str
    data_count: int
    data_keys: List[str]
    age: str

@router.get("/secrets", response_model=List[SecretInfo])
async def get_secrets(
    session_id: str = Query(...),
    namespace: str = Query("default")
):
    """Get secrets in a namespace (metadata only, no values for security)"""
    result = ssh_manager.execute_command(
        session_id,
        f"kubectl get secrets -n {namespace} -o json"
    )

    if not result["success"]:
        raise HTTPException(status_code=500, detail=result.get("error"))

    if not result.get("stdout"):
        return []

    try:
        data = json.loads(result["stdout"])
    except json.JSONDecodeError as e:
        raise HTTPException(status_code=500, detail=f"Failed to parse kubectl output: {str(e)}")

    secrets = []
    for item in data.get("items", []):
        data_dict = item.get("data", {})
        secrets.append(SecretInfo(
            name=item["metadata"]["name"],
            namespace=item["metadata"]["namespace"],
            type=item.get("type", "Opaque"),
            data_count=len(data_dict),
            data_keys=list(data_dict.keys()),
            age=item["metadata"].get("creationTimestamp", "")
        ))

    return secrets


# ============== Events API ==============

class EventInfo(BaseModel):
    name: str
    namespace: str
    type: str  # Normal or Warning
    reason: str
    message: str
    involved_object: str
    count: int
    first_timestamp: Optional[str]
    last_timestamp: Optional[str]

@router.get("/events", response_model=List[EventInfo])
async def get_events(
    session_id: str = Query(...),
    namespace: str = Query("default"),
    limit: int = Query(100)
):
    """Get events in a namespace"""
    result = ssh_manager.execute_command(
        session_id,
        f"kubectl get events -n {namespace} -o json --sort-by='.lastTimestamp'"
    )

    if not result["success"]:
        raise HTTPException(status_code=500, detail=result.get("error"))

    if not result.get("stdout"):
        return []

    try:
        data = json.loads(result["stdout"])
    except json.JSONDecodeError as e:
        raise HTTPException(status_code=500, detail=f"Failed to parse kubectl output: {str(e)}")

    events = []
    items = data.get("items", [])
    # Get last N events (most recent)
    for item in items[-limit:]:
        involved = item.get("involvedObject", {})
        involved_str = f"{involved.get('kind', 'Unknown')}/{involved.get('name', 'unknown')}"

        events.append(EventInfo(
            name=item["metadata"]["name"],
            namespace=item["metadata"]["namespace"],
            type=item.get("type", "Normal"),
            reason=item.get("reason", ""),
            message=item.get("message", ""),
            involved_object=involved_str,
            count=item.get("count", 1),
            first_timestamp=item.get("firstTimestamp"),
            last_timestamp=item.get("lastTimestamp")
        ))

    # Reverse to show newest first
    events.reverse()
    return events


# ============== Nodes API ==============

class NodeCondition(BaseModel):
    type: str
    status: str
    reason: Optional[str]
    message: Optional[str]

class NodeResource(BaseModel):
    cpu: str
    memory: str
    pods: str

class NodeInfo(BaseModel):
    name: str
    status: str
    roles: List[str]
    version: str
    os: str
    kernel: str
    container_runtime: str
    architecture: str
    internal_ip: Optional[str]
    external_ip: Optional[str]
    conditions: List[NodeCondition]
    capacity: NodeResource
    allocatable: NodeResource
    age: str

@router.get("/nodes", response_model=List[NodeInfo])
async def get_nodes(session_id: str = Query(...)):
    """Get all nodes in the cluster"""
    result = ssh_manager.execute_command(
        session_id,
        "kubectl get nodes -o json"
    )

    if not result["success"]:
        raise HTTPException(status_code=500, detail=result.get("error"))

    if not result.get("stdout"):
        return []

    try:
        data = json.loads(result["stdout"])
    except json.JSONDecodeError as e:
        raise HTTPException(status_code=500, detail=f"Failed to parse kubectl output: {str(e)}")

    nodes = []
    for item in data.get("items", []):
        metadata = item.get("metadata", {})
        spec = item.get("spec", {})
        status = item.get("status", {})
        node_info = status.get("nodeInfo", {})

        # Get node roles from labels
        labels = metadata.get("labels", {})
        roles = []
        for key in labels:
            if key.startswith("node-role.kubernetes.io/"):
                role = key.replace("node-role.kubernetes.io/", "")
                roles.append(role)
        if not roles:
            roles = ["worker"]

        # Get node status
        conditions = status.get("conditions", [])
        node_status = "NotReady"
        for cond in conditions:
            if cond["type"] == "Ready" and cond["status"] == "True":
                node_status = "Ready"
                break

        # Get IP addresses
        addresses = status.get("addresses", [])
        internal_ip = None
        external_ip = None
        for addr in addresses:
            if addr["type"] == "InternalIP":
                internal_ip = addr["address"]
            elif addr["type"] == "ExternalIP":
                external_ip = addr["address"]

        # Parse conditions
        parsed_conditions = []
        for cond in conditions:
            parsed_conditions.append(NodeCondition(
                type=cond.get("type", ""),
                status=cond.get("status", ""),
                reason=cond.get("reason"),
                message=cond.get("message")
            ))

        # Get capacity and allocatable resources
        capacity = status.get("capacity", {})
        allocatable = status.get("allocatable", {})

        nodes.append(NodeInfo(
            name=metadata.get("name", ""),
            status=node_status,
            roles=roles,
            version=node_info.get("kubeletVersion", ""),
            os=node_info.get("osImage", ""),
            kernel=node_info.get("kernelVersion", ""),
            container_runtime=node_info.get("containerRuntimeVersion", ""),
            architecture=node_info.get("architecture", ""),
            internal_ip=internal_ip,
            external_ip=external_ip,
            conditions=parsed_conditions,
            capacity=NodeResource(
                cpu=capacity.get("cpu", "0"),
                memory=capacity.get("memory", "0"),
                pods=capacity.get("pods", "0")
            ),
            allocatable=NodeResource(
                cpu=allocatable.get("cpu", "0"),
                memory=allocatable.get("memory", "0"),
                pods=allocatable.get("pods", "0")
            ),
            age=metadata.get("creationTimestamp", "")
        ))

    return nodes


# ============== Pod Details API ==============

class ContainerStatus(BaseModel):
    name: str
    image: str
    ready: bool
    restart_count: int
    state: str
    state_reason: Optional[str]
    started_at: Optional[str]

class PodDetail(BaseModel):
    name: str
    namespace: str
    status: str
    phase: str
    host_ip: Optional[str]
    pod_ip: Optional[str]
    qos_class: str
    node_name: Optional[str]
    service_account: str
    containers: List[ContainerStatus]
    labels: dict
    annotations: dict
    conditions: List[dict]
    age: str

@router.get("/pods/{name}/detail", response_model=PodDetail)
async def get_pod_detail(
    name: str,
    session_id: str = Query(...),
    namespace: str = Query("default")
):
    """Get detailed pod information"""
    result = ssh_manager.execute_command(
        session_id,
        f"kubectl get pod {name} -n {namespace} -o json"
    )

    if not result["success"]:
        raise HTTPException(status_code=500, detail=result.get("error"))

    if not result.get("stdout"):
        raise HTTPException(status_code=404, detail=f"Pod {name} not found")

    try:
        item = json.loads(result["stdout"])
    except json.JSONDecodeError as e:
        raise HTTPException(status_code=500, detail=f"Failed to parse kubectl output: {str(e)}")

    metadata = item.get("metadata", {})
    spec = item.get("spec", {})
    status = item.get("status", {})

    # Parse container statuses
    containers = []
    container_statuses = status.get("containerStatuses", [])
    for cs in container_statuses:
        state = cs.get("state", {})
        state_name = list(state.keys())[0] if state else "unknown"
        state_info = state.get(state_name, {})

        containers.append(ContainerStatus(
            name=cs.get("name", ""),
            image=cs.get("image", ""),
            ready=cs.get("ready", False),
            restart_count=cs.get("restartCount", 0),
            state=state_name,
            state_reason=state_info.get("reason"),
            started_at=state_info.get("startedAt")
        ))

    return PodDetail(
        name=metadata.get("name", ""),
        namespace=metadata.get("namespace", ""),
        status=status.get("phase", "Unknown"),
        phase=status.get("phase", "Unknown"),
        host_ip=status.get("hostIP"),
        pod_ip=status.get("podIP"),
        qos_class=status.get("qosClass", ""),
        node_name=spec.get("nodeName"),
        service_account=spec.get("serviceAccountName", "default"),
        containers=containers,
        labels=metadata.get("labels", {}),
        annotations=metadata.get("annotations", {}),
        conditions=status.get("conditions", []),
        age=metadata.get("creationTimestamp", "")
    )