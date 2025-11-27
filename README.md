# K8s Dashboard - Modern Web UI

A modern, beautiful Kubernetes management dashboard with real-time monitoring and session persistence.

## 🎨 Features

- **Modern UI with Radix UI & Tailwind CSS**
  - Glassmorphism effects
  - Smooth animations with Framer Motion
  - Dark/Light theme support
  - Responsive design

- **Real-time Monitoring**
  - WebSocket-based log streaming
  - Live pod status updates
  - Interactive dashboards with Recharts

- **Session Management**
  - Automatic SSH keep-alive
  - Secure credential storage
  - Auto-reconnect capability

## 🚀 Quick Start

### Using Docker Compose (Recommended)

```bash
# Clone the repository
git clone <repository-url>
cd k8s-dashboard

# Start all services
docker-compose up -d

# Access the application
open http://localhost:50006
```

### Manual Setup

#### Backend Setup
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

#### Frontend Setup
```bash
cd frontend
npm install
npm run dev
# Access at http://localhost:50006
```

## 📁 Project Structure

```
k8s-dashboard/
├── backend/          # FastAPI backend
│   ├── app/
│   │   ├── api/     # API endpoints
│   │   ├── core/    # Core configurations
│   │   ├── services/# Business logic
│   │   └── websocket/# WebSocket handlers
│   └── requirements.txt
├── frontend/         # React + Radix UI frontend
│   ├── src/
│   │   ├── components/# Reusable components
│   │   ├── pages/    # Page components
│   │   ├── hooks/    # Custom hooks
│   │   └── services/ # API clients
│   └── package.json
├── docker/          # Docker configurations
├── scripts/         # Utility scripts
└── docker-compose.yml
```

## 🛠️ Tech Stack

### Backend
- **FastAPI** - Modern Python web framework
- **Paramiko** - SSH client for Python
- **WebSockets** - Real-time communication
- **Redis** - Session storage
- **JWT** - Authentication

### Frontend
- **React 18** - UI framework
- **TypeScript** - Type safety
- **Radix UI** - Headless component library
- **Tailwind CSS** - Utility-first CSS
- **Framer Motion** - Animations
- **Recharts** - Data visualization
- **Vite** - Build tool

## 🔧 Configuration

### Environment Variables

Create `.env` files in both `backend/` and `frontend/` directories:

#### Backend (.env)
```env
SECRET_KEY=your-secret-key
REDIS_HOST=localhost
REDIS_PORT=6379
SSH_TIMEOUT=30
SSH_KEEPALIVE_INTERVAL=10
```

#### Frontend (.env)
```env
VITE_API_URL=http://localhost:8000/api/v1
VITE_WS_URL=ws://localhost:8000
```

## 📊 API Documentation

Once the backend is running, access the API documentation at:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## 🧪 Testing

```bash
# Backend tests
cd backend
pytest

# Frontend tests
cd frontend
npm test
```

## 📦 Production Build

```bash
# Build with Docker
docker-compose -f docker-compose.prod.yml build

# Or build separately
cd frontend && npm run build
cd backend && pip install -r requirements.txt
```

## 📝 License

MIT License

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📞 Support

For issues and questions, please open a GitHub issue.