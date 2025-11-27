#!/bin/bash

# K8s Dashboard Startup Script
set -e

echo "🚀 Starting K8s Dashboard..."
echo "================================"

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# Check if running with Docker or locally
if [ "$1" = "docker" ]; then
    echo -e "${YELLOW}Starting with Docker Compose...${NC}"
    docker-compose up -d
    echo -e "${GREEN}✅ Application started!${NC}"
    echo -e "Access the dashboard at: ${GREEN}http://localhost:50006${NC}"

elif [ "$1" = "dev" ]; then
    echo -e "${YELLOW}Starting in development mode...${NC}"

    # Start backend
    echo -e "${YELLOW}Starting backend...${NC}"
    cd backend
    python -m venv venv 2>/dev/null || true
    source venv/bin/activate || . venv/Scripts/activate
    pip install -r requirements.txt
    uvicorn app.main:app --reload --port 8000 &
    BACKEND_PID=$!

    # Start frontend
    echo -e "${YELLOW}Starting frontend...${NC}"
    cd ../frontend
    npm install
    npm run dev &
    FRONTEND_PID=$!

    echo -e "${GREEN}✅ Development servers started!${NC}"
    echo -e "Frontend: ${GREEN}http://localhost:50006${NC}"
    echo -e "Backend API: ${GREEN}http://localhost:8000/docs${NC}"

    # Wait for interrupt
    trap "kill $BACKEND_PID $FRONTEND_PID; exit" INT
    wait

else
    echo "Usage: ./start.sh [docker|dev]"
    echo "  docker - Start with Docker Compose"
    echo "  dev    - Start in development mode"
    exit 1
fi