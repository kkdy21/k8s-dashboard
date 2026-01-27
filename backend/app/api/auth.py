"""Authentication endpoints"""
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
from typing import Optional, Tuple
from datetime import datetime, timedelta
from jose import jwt
import secrets

from ..core.config import settings
from ..services import ssh_manager_instance as ssh_manager

router = APIRouter()

class LoginRequest(BaseModel):
    hostname: str
    port: int = 22
    username: str
    password: Optional[str] = None
    private_key: Optional[str] = None
    remember_me: bool = False

class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    session_id: str

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    """Create JWT access token"""
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=15))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

@router.post("/login", response_model=LoginResponse)
async def login(request: LoginRequest):
    """Login and establish SSH connection"""
    session_id = secrets.token_urlsafe(32)

    # Create SSH connection
    success, error_msg = ssh_manager.create_connection(
        session_id=session_id,
        hostname=request.hostname,
        username=request.username,
        password=request.password,
        private_key=request.private_key,
        port=request.port
    )

    if not success:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=error_msg or "Failed to establish SSH connection"
        )

    # Create access token
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": request.username, "session_id": session_id},
        expires_delta=access_token_expires
    )

    return LoginResponse(
        access_token=access_token,
        session_id=session_id
    )

class LogoutRequest(BaseModel):
    session_id: str

@router.post("/logout")
async def logout(request: LogoutRequest):
    """Logout and close SSH connection"""
    ssh_manager.close_connection(request.session_id)
    return {"message": "Logged out successfully"}

@router.get("/status")
async def get_connection_status(session_id: str):
    """Get connection status"""
    is_active = ssh_manager.get_connection_status(session_id)
    return {"session_id": session_id, "active": is_active}