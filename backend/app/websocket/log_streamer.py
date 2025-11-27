"""WebSocket log streaming handler"""
from fastapi import WebSocket, WebSocketDisconnect
import asyncio
import json
import logging
from typing import Dict, Set
from datetime import datetime

logger = logging.getLogger(__name__)

class ConnectionManager:
    """Manages WebSocket connections"""

    def __init__(self):
        self.active_connections: Dict[str, WebSocket] = {}
        self.subscriptions: Dict[str, Set[str]] = {}

    async def connect(self, websocket: WebSocket, session_id: str):
        """Accept WebSocket connection"""
        await websocket.accept()
        self.active_connections[session_id] = websocket
        logger.info(f"WebSocket connected for session {session_id}")

    def disconnect(self, session_id: str):
        """Disconnect WebSocket"""
        if session_id in self.active_connections:
            del self.active_connections[session_id]
        if session_id in self.subscriptions:
            del self.subscriptions[session_id]
        logger.info(f"WebSocket disconnected for session {session_id}")

    async def send_message(self, session_id: str, message: dict):
        """Send message to specific session"""
        if session_id in self.active_connections:
            try:
                await self.active_connections[session_id].send_json(message)
            except Exception as e:
                logger.error(f"Failed to send message: {e}")

    def subscribe_to_pod(self, session_id: str, pod_id: str):
        """Subscribe to pod logs"""
        if session_id not in self.subscriptions:
            self.subscriptions[session_id] = set()
        self.subscriptions[session_id].add(pod_id)

    def unsubscribe_from_pod(self, session_id: str, pod_id: str):
        """Unsubscribe from pod logs"""
        if session_id in self.subscriptions:
            self.subscriptions[session_id].discard(pod_id)

# Global connection manager
manager = ConnectionManager()

async def log_stream_handler(websocket: WebSocket, session_id: str):
    """Handle WebSocket connection for log streaming"""
    await manager.connect(websocket, session_id)

    try:
        while True:
            # Receive message from client
            data = await websocket.receive_json()
            message_type = data.get("type")

            if message_type == "subscribe":
                pod_id = data.get("pod_id")
                namespace = data.get("namespace")
                manager.subscribe_to_pod(session_id, f"{namespace}/{pod_id}")

                # Start streaming logs
                asyncio.create_task(stream_pod_logs(session_id, namespace, pod_id))

            elif message_type == "unsubscribe":
                pod_id = data.get("pod_id")
                namespace = data.get("namespace")
                manager.unsubscribe_from_pod(session_id, f"{namespace}/{pod_id}")

            elif message_type == "heartbeat":
                await manager.send_message(session_id, {
                    "type": "heartbeat",
                    "timestamp": datetime.now().isoformat()
                })

            elif message_type == "command":
                command = data.get("command")
                await execute_command(session_id, command)

    except WebSocketDisconnect:
        manager.disconnect(session_id)
    except Exception as e:
        logger.error(f"WebSocket error: {str(e)}")
        manager.disconnect(session_id)

async def stream_pod_logs(session_id: str, namespace: str, pod_name: str):
    """Stream pod logs to WebSocket"""
    from ..services import ssh_manager_instance as ssh_manager

    try:
        # Get last 100 lines first
        command = f"kubectl logs -n {namespace} {pod_name} --tail=100"
        result = ssh_manager.execute_command(session_id, command)

        if result["success"]:
            await manager.send_message(session_id, {
                "type": "log",
                "pod": pod_name,
                "namespace": namespace,
                "content": result["stdout"],
                "timestamp": datetime.now().isoformat()
            })
        else:
            await manager.send_message(session_id, {
                "type": "error",
                "message": result.get("error", "Failed to get logs")
            })

        # TODO: Implement follow logs with streaming

    except Exception as e:
        logger.error(f"Failed to stream logs: {str(e)}")
        await manager.send_message(session_id, {
            "type": "error",
            "message": str(e)
        })

async def execute_command(session_id: str, command: str):
    """Execute command and send result"""
    from ..services import ssh_manager_instance as ssh_manager

    try:
        result = ssh_manager.execute_command(session_id, command)

        await manager.send_message(session_id, {
            "type": "command_result",
            "command": command,
            "stdout": result.get("stdout", ""),
            "stderr": result.get("stderr", ""),
            "success": result.get("success", False),
            "timestamp": datetime.now().isoformat()
        })

    except Exception as e:
        logger.error(f"Failed to execute command: {str(e)}")
        await manager.send_message(session_id, {
            "type": "error",
            "message": str(e)
        })