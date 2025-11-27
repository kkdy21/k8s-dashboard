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