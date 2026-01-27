"""SSH connection manager"""
import paramiko
import threading
import time
import logging
import socket
from typing import Dict, Optional, Any, Tuple
from contextlib import contextmanager

logger = logging.getLogger(__name__)

class SSHManager:
    """Manages SSH connections with keep-alive functionality"""

    def __init__(self):
        self.connections: Dict[str, paramiko.SSHClient] = {}
        self.keep_alive_threads: Dict[str, threading.Thread] = {}
        self.lock = threading.Lock()
        self._redis_manager = None

    @property
    def redis_manager(self):
        """Lazy load redis_manager to avoid circular imports"""
        if self._redis_manager is None:
            from .redis_manager import redis_manager
            self._redis_manager = redis_manager
        return self._redis_manager

    def create_connection(
        self,
        session_id: str,
        hostname: str,
        username: str,
        password: Optional[str] = None,
        private_key: Optional[str] = None,
        port: int = 22
    ) -> Tuple[bool, Optional[str]]:
        """Create and store SSH connection. Returns (success, error_message)"""
        try:
            client = paramiko.SSHClient()
            client.set_missing_host_key_policy(paramiko.AutoAddPolicy())

            connect_kwargs = {
                "hostname": hostname,
                "port": port,
                "username": username,
                "timeout": 10,
                "allow_agent": False,
                "look_for_keys": False,
            }

            if password:
                connect_kwargs["password"] = password
            elif private_key:
                from io import StringIO
                key = paramiko.RSAKey.from_private_key(StringIO(private_key))
                connect_kwargs["pkey"] = key

            client.connect(**connect_kwargs)

            with self.lock:
                # Close existing connection if any
                if session_id in self.connections:
                    self.close_connection(session_id)

                self.connections[session_id] = client

                # Start keep-alive thread
                self._start_keep_alive(session_id)

            # Save session to Redis
            session_data = {
                "hostname": hostname,
                "port": port,
                "username": username,
                "password": password,
                "private_key": private_key
            }
            self.redis_manager.save_session(session_id, session_data)

            logger.info(f"SSH connection established for session {session_id}")
            return True, None

        except socket.timeout:
            error_msg = f"Connection timed out - server {hostname}:{port} is not reachable"
            logger.error(f"Failed to create SSH connection: {error_msg}")
            return False, error_msg
        except paramiko.AuthenticationException as e:
            error_msg = f"Authentication failed: {str(e)}"
            logger.error(f"Failed to create SSH connection: {error_msg}")
            return False, error_msg
        except paramiko.SSHException as e:
            error_msg = f"SSH error: {str(e)}"
            logger.error(f"Failed to create SSH connection: {error_msg}")
            return False, error_msg
        except Exception as e:
            error_msg = str(e)
            logger.error(f"Failed to create SSH connection: {error_msg}")
            return False, error_msg

    def _start_keep_alive(self, session_id: str):
        """Start keep-alive thread for connection"""
        def keep_alive():
            while session_id in self.connections:
                try:
                    with self.lock:
                        client = self.connections.get(session_id)

                    if client and client.get_transport() and client.get_transport().is_active():
                        # Send keep-alive command
                        stdin, stdout, stderr = client.exec_command("echo keep-alive", timeout=5)
                        stdout.read()  # Consume output
                        logger.debug(f"Keep-alive sent for session {session_id}")
                    else:
                        logger.warning(f"Connection {session_id} is not active")
                        break
                except Exception as e:
                    logger.error(f"Keep-alive failed for {session_id}: {str(e)}")
                    break
                time.sleep(30)  # Send keep-alive every 30 seconds

        thread = threading.Thread(target=keep_alive, daemon=True)
        thread.start()
        self.keep_alive_threads[session_id] = thread

    def execute_command(
        self,
        session_id: str,
        command: str,
        timeout: Optional[int] = 30
    ) -> Dict[str, Any]:
        """Execute command on SSH connection"""
        try:
            with self.lock:
                client = self.connections.get(session_id)

            if not client:
                logger.warning(f"No active connection for session {session_id}, attempting to reconnect...")

                # Try to reconnect using session data from Redis
                session_data = self.redis_manager.get_session(session_id)
                if session_data:
                    logger.info(f"Found session data in Redis, reconnecting...")
                    success = self.create_connection(
                        session_id=session_id,
                        hostname=session_data["hostname"],
                        username=session_data["username"],
                        password=session_data.get("password"),
                        private_key=session_data.get("private_key"),
                        port=session_data["port"]
                    )

                    if success:
                        with self.lock:
                            client = self.connections.get(session_id)
                    else:
                        logger.error(f"Failed to reconnect for session {session_id}")
                        return {
                            "success": False,
                            "error": "Failed to reconnect SSH session"
                        }
                else:
                    logger.error(f"No session data found in Redis for {session_id}")
                    return {
                        "success": False,
                        "error": "Session expired. Please login again."
                    }

            logger.info(f"Executing command for session {session_id}: {command}")

            # For kubectl commands, we need to ensure proper environment
            # Use bash -l to load the login shell profile which may have kubectl config
            needs_credentials = False
            username = None
            password = None

            if command.strip().startswith('kubectl'):
                # Get session data to extract username for OIDC login
                session_data = self.redis_manager.get_session(session_id)
                if session_data and session_data.get('username'):
                    username = session_data['username']
                    password = session_data.get('password', '')
                    needs_credentials = True

                    # Wrap command in bash to load login environment
                    command = f"bash -l -c '{command}'"
                else:
                    command = f"bash -l -c '{command}'"

            stdin, stdout, stderr = client.exec_command(command, timeout=timeout, get_pty=True)

            # If kubectl command needs credentials, send them via stdin
            if needs_credentials and username:
                try:
                    # kubectl oidc-login prompts for username then password
                    stdin.write(f"{username}\n")
                    stdin.write(f"{password}\n")
                    stdin.flush()
                    logger.debug(f"Sent credentials via stdin for kubectl authentication")
                except Exception as e:
                    logger.warning(f"Failed to send credentials via stdin: {str(e)}")

            stdout_content = stdout.read().decode("utf-8")
            stderr_content = stderr.read().decode("utf-8")
            exit_status = stdout.channel.recv_exit_status()

            # Clean up credentials from stdout if they were echoed
            if needs_credentials and username and password:
                # Log original output for debugging
                logger.debug(f"Original stdout (first 200 chars): {stdout_content[:200]}")

                # Remove username and password lines from the beginning of output
                lines = stdout_content.split('\n')
                cleaned_lines = []
                skip_count = 0

                for i, line in enumerate(lines):
                    # Skip lines that match username or password (first 10 lines only)
                    if i < 10 and (line.strip() == username or line.strip() == password or line.strip() == 'Username:' or line.strip() == 'Password:'):
                        skip_count += 1
                        logger.debug(f"Skipping line {i}: {line[:50]}")
                        continue
                    cleaned_lines.append(line)

                stdout_content = '\n'.join(cleaned_lines)
                logger.debug(f"Removed {skip_count} credential lines. Cleaned output (first 200 chars): {stdout_content[:200]}")

            logger.info(f"Command exit status: {exit_status}")
            if stderr_content:
                logger.warning(f"Command stderr: {stderr_content}")

            # Log first 500 chars of stdout for debugging
            if stdout_content:
                logger.debug(f"Command stdout (first 500 chars): {stdout_content[:500]}")

            return {
                "success": True,
                "stdout": stdout_content,
                "stderr": stderr_content,
                "exit_status": exit_status
            }

        except Exception as e:
            logger.error(f"Command execution failed for session {session_id}: {str(e)}", exc_info=True)
            return {
                "success": False,
                "error": str(e)
            }

    def close_connection(self, session_id: str):
        """Close SSH connection and stop keep-alive"""
        with self.lock:
            if session_id in self.connections:
                try:
                    self.connections[session_id].close()
                except:
                    pass
                del self.connections[session_id]
                logger.info(f"Closed connection for session {session_id}")

            if session_id in self.keep_alive_threads:
                del self.keep_alive_threads[session_id]

        # Delete session from Redis
        self.redis_manager.delete_session(session_id)

    def get_connection_status(self, session_id: str) -> bool:
        """Check if connection is active"""
        with self.lock:
            client = self.connections.get(session_id)
            if client:
                transport = client.get_transport()
                return transport and transport.is_active()
        return False

    def get_active_sessions(self) -> list:
        """Get list of active session IDs"""
        with self.lock:
            return list(self.connections.keys())