# Docker Development Environment

This document explains how to set up and use the Docker development environment for the Smart Tourist Safety application.

## 🐳 Services Overview

The Docker Compose configuration includes the following services:

### Core Services
- **Backend API** (`backend`) - Node.js/Express API server with TypeScript
- **Redis Cache** (`redis`) - In-memory data store for caching and sessions

### Optional Services (Profiles)
- **Frontend** (`frontend`) - React development server (profile: `frontend`)
- **Database Admin** (`adminer`) - Web-based database management (profile: `admin`)
- **Redis Admin** (`redis-commander`) - Web-based Redis management (profile: `admin`)

## 🚀 Quick Start

### 1. Basic Setup (Backend + Redis)
```bash
# Start core services
docker-compose up -d

# View logs
docker-compose logs -f backend

# Stop services
docker-compose down
```

### 2. Full Development Setup
```bash
# Start all development services including frontend
docker-compose --profile frontend up -d

# Start with admin tools
docker-compose --profile admin --profile frontend up -d
```

### 3. Production-like Setup
```bash
# Start only backend and Redis (no dev tools)
docker-compose up -d backend redis
```

## 📋 Service Details

### Backend API Service
- **Port**: 3000
- **Health Check**: `http://localhost:3000/health`
- **Environment**: Development with hot reload
- **Features**:
  - TypeScript compilation
  - Nodemon for auto-restart
  - SQLite database
  - Redis integration
  - Comprehensive security middleware
  - Logging to `/app/logs`

### Redis Cache Service
- **Port**: 6379
- **Password**: `redis-password`
- **Features**:
  - Persistent data storage
  - Health monitoring
  - Password protection

### Frontend Service (Optional)
- **Port**: 3001
- **Profile**: `frontend`
- **Features**:
  - React development server
  - Hot module replacement
  - API integration with backend

### Admin Tools (Optional)
- **Adminer**: `http://localhost:8080` (Database management)
- **Redis Commander**: `http://localhost:8081` (Redis management)
- **Profile**: `admin`

## 🔧 Configuration

### Environment Variables
The backend service uses these environment variables:

```env
# Core Configuration
NODE_ENV=development
PORT=3000
DATABASE_URL=sqlite:./dev.sqlite3

# Redis Configuration
REDIS_URL=redis://redis:6379
REDIS_ENABLED=true

# Security Configuration
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_REFRESH_SECRET=your-super-secret-refresh-key-change-in-production
CORS_ORIGIN=http://localhost:3001
SECURITY_ENABLED=true
MAINTENANCE_MODE=false

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=1000
BRUTE_FORCE_ENABLED=true
```

### Custom Configuration
To override default settings:

1. Create a `.env.docker` file in the backend directory
2. Add your custom environment variables
3. Update the docker-compose.yml to use the env file:

```yaml
backend:
  env_file:
    - ./backend/.env.docker
```

## 🛠️ Development Workflow

### Starting Development
```bash
# 1. Start the development environment
docker-compose --profile frontend up -d

# 2. Check service status
docker-compose ps

# 3. View logs
docker-compose logs -f backend
```

### Making Code Changes
- Backend code changes trigger automatic restart (nodemon)
- Frontend code changes trigger hot module replacement
- Database changes persist in SQLite file
- Redis data persists in Docker volume

### Debugging
```bash
# Access backend container shell
docker-compose exec backend sh

# Access Redis CLI
docker-compose exec redis redis-cli -a redis-password

# View service logs
docker-compose logs backend
docker-compose logs redis
```

### Database Management
```bash
# Start Adminer for database management
docker-compose --profile admin up -d adminer

# Access at http://localhost:8080
# Server: sqlite
# Database: /app/dev.sqlite3
```

### Redis Management
```bash
# Start Redis Commander
docker-compose --profile admin up -d redis-commander

# Access at http://localhost:8081
```

## 📊 Monitoring & Health Checks

### Service Health
```bash
# Check all service health
docker-compose ps

# Manual health check
curl http://localhost:3000/health
```

### Application Monitoring
- **API Health**: `GET http://localhost:3000/health`
- **Security Metrics**: `GET http://localhost:3000/api/security/metrics`
- **Logs**: Available in `./backend/logs/` directory

## 🔒 Security Considerations

### Development Security
- Redis password protection enabled
- CORS configured for frontend origin
- Security middleware active
- Rate limiting enabled
- Brute force protection active

### Production Preparation
1. **Change Default Secrets**:
   ```bash
   # Generate secure secrets
   openssl rand -base64 32  # For JWT_SECRET
   openssl rand -base64 32  # For JWT_REFRESH_SECRET
   ```

2. **Update Environment Variables**:
   - Set production database URL
   - Configure production Redis
   - Update CORS origins
   - Enable HTTPS

3. **Security Hardening**:
   - Remove development profiles
   - Use production Docker images
   - Enable container security scanning
   - Configure proper network policies

## 🚨 Troubleshooting

### Common Issues

**Port Conflicts**:
```bash
# Check what's using the ports
netstat -tulpn | grep :3000
netstat -tulpn | grep :6379

# Change ports in docker-compose.yml if needed
```

**Permission Issues**:
```bash
# Fix file permissions
sudo chown -R $USER:$USER ./backend/logs
sudo chown -R $USER:$USER ./backend/dev.sqlite3
```

**Redis Connection Issues**:
```bash
# Check Redis container logs
docker-compose logs redis

# Test Redis connection
docker-compose exec redis redis-cli -a redis-password ping
```

**Backend Won't Start**:
```bash
# Check backend logs
docker-compose logs backend

# Rebuild backend image
docker-compose build backend

# Clear node_modules and rebuild
docker-compose down
docker volume prune
docker-compose up --build
```

### Performance Issues
```bash
# Monitor resource usage
docker stats

# Clean up unused resources
docker system prune -a

# Restart services
docker-compose restart
```

## 📝 Available Commands

### Docker Compose Commands
```bash
# Start services
docker-compose up -d                    # Core services
docker-compose --profile frontend up -d # With frontend
docker-compose --profile admin up -d    # With admin tools

# Stop services
docker-compose down                      # Stop all
docker-compose stop backend             # Stop specific service

# View logs
docker-compose logs -f                  # All services
docker-compose logs -f backend          # Specific service

# Rebuild services
docker-compose build                     # All services
docker-compose build backend            # Specific service

# Execute commands
docker-compose exec backend npm test    # Run tests
docker-compose exec backend npm run build # Build project
```

### Service URLs
- **Backend API**: http://localhost:3000
- **Frontend**: http://localhost:3001 (if enabled)
- **Adminer**: http://localhost:8080 (if enabled)
- **Redis Commander**: http://localhost:8081 (if enabled)

## 🔄 Data Persistence

### Volumes
- **Redis Data**: Persisted in `redis_data` volume
- **SQLite Database**: Persisted in `./backend/dev.sqlite3`
- **Application Logs**: Persisted in `./backend/logs/`
- **Source Code**: Live-mounted for development

### Backup & Restore
```bash
# Backup Redis data
docker-compose exec redis redis-cli -a redis-password --rdb /data/backup.rdb

# Backup SQLite database
cp ./backend/dev.sqlite3 ./backend/dev.sqlite3.backup

# Restore from backup
cp ./backend/dev.sqlite3.backup ./backend/dev.sqlite3
docker-compose restart backend
```

---

**Note**: This Docker setup is optimized for development. For production deployment, additional security hardening, performance optimization, and monitoring should be implemented.