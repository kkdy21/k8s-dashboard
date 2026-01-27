"""Application configuration"""
from pydantic_settings import BaseSettings
from typing import List, Optional
import secrets

class Settings(BaseSettings):
    """Application settings"""

    # API Settings
    API_V1_STR: str = "/api/v1"
    PROJECT_NAME: str = "K8s Dashboard"
    VERSION: str = "1.0.0"

    # Security
    SECRET_KEY: str = secrets.token_urlsafe(32)
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    ALGORITHM: str = "HS256"

    # CORS Origins
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:50006",
        "http://localhost:40006",
        "http://127.0.0.1:50006",
        "http://127.0.0.1:40006",
    ]

    # Redis Configuration
    REDIS_HOST: str = "redis"  # Docker service name
    REDIS_PORT: int = 6379
    REDIS_DB: int = 0
    REDIS_PASSWORD: Optional[str] = None

    # SSH Configuration
    SSH_TIMEOUT: int = 30
    SSH_KEEPALIVE_INTERVAL: int = 10
    SSH_MAX_SESSIONS: int = 100

    # WebSocket Configuration
    WS_HEARTBEAT_INTERVAL: int = 30
    WS_MESSAGE_QUEUE_SIZE: int = 1000

    # Kubernetes Configuration
    K8S_DEFAULT_NAMESPACE: str = "default"
    K8S_POD_LOG_TAIL_LINES: int = 100

    class Config:
        env_file = ".env"
        case_sensitive = True

# Create settings instance
settings = Settings()