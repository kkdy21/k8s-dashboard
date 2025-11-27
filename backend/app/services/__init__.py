"""Services module"""
from .ssh_manager import SSHManager

# Create a single shared instance
ssh_manager_instance = SSHManager()

__all__ = ['SSHManager', 'ssh_manager_instance']