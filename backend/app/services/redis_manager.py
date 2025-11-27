"""Redis session manager"""
import redis
import json
import logging
from typing import Optional, Dict, Any
from ..core.config import settings

logger = logging.getLogger(__name__)

class RedisManager:
    """Manages session data in Redis"""

    def __init__(self):
        self.redis_client = redis.Redis(
            host=settings.REDIS_HOST,
            port=settings.REDIS_PORT,
            decode_responses=True
        )
        self.session_prefix = "session:"
        self.session_ttl = 3600  # 1 hour

    def save_session(self, session_id: str, data: Dict[str, Any]):
        """Save session data to Redis"""
        try:
            key = f"{self.session_prefix}{session_id}"
            self.redis_client.setex(
                key,
                self.session_ttl,
                json.dumps(data)
            )
            logger.info(f"Session {session_id} saved to Redis")
            return True
        except Exception as e:
            logger.error(f"Failed to save session to Redis: {str(e)}")
            return False

    def get_session(self, session_id: str) -> Optional[Dict[str, Any]]:
        """Get session data from Redis"""
        try:
            key = f"{self.session_prefix}{session_id}"
            data = self.redis_client.get(key)
            if data:
                # Extend TTL on access
                self.redis_client.expire(key, self.session_ttl)
                return json.loads(data)
            return None
        except Exception as e:
            logger.error(f"Failed to get session from Redis: {str(e)}")
            return None

    def delete_session(self, session_id: str):
        """Delete session from Redis"""
        try:
            key = f"{self.session_prefix}{session_id}"
            self.redis_client.delete(key)
            logger.info(f"Session {session_id} deleted from Redis")
        except Exception as e:
            logger.error(f"Failed to delete session from Redis: {str(e)}")

    def extend_session(self, session_id: str):
        """Extend session TTL"""
        try:
            key = f"{self.session_prefix}{session_id}"
            self.redis_client.expire(key, self.session_ttl)
        except Exception as e:
            logger.error(f"Failed to extend session TTL: {str(e)}")

    def get_all_sessions(self) -> list:
        """Get all active session IDs"""
        try:
            pattern = f"{self.session_prefix}*"
            keys = self.redis_client.keys(pattern)
            return [key.replace(self.session_prefix, "") for key in keys]
        except Exception as e:
            logger.error(f"Failed to get all sessions: {str(e)}")
            return []

# Create singleton instance
redis_manager = RedisManager()