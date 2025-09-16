# Full-Stack Application with Security Features

A comprehensive Node.js/TypeScript backend application with advanced security features, authentication, and monitoring capabilities.

## 🚀 Features

### Backend Features
- **TypeScript** - Full type safety and modern JavaScript features
- **Express.js** - Fast, unopinionated web framework
- **SQLite Database** - Lightweight, file-based database with Sequelize ORM
- **JWT Authentication** - Secure token-based authentication
- **Comprehensive Security** - Multiple layers of protection
- **Rate Limiting** - Advanced rate limiting with different tiers
- **Input Sanitization** - XSS and NoSQL injection protection
- **Security Monitoring** - Real-time security event tracking
- **Health Checks** - Application health monitoring
- **Logging** - Structured logging with Winston
- **CORS** - Cross-origin resource sharing configuration
- **Docker Support** - Containerized development environment

### Security Features
- **Rate Limiting** - Multiple tiers (general, auth, API)
- **Brute Force Protection** - Account lockout mechanisms
- **XSS Prevention** - Input sanitization with DOMPurify
- **NoSQL Injection Protection** - Query sanitization
- **Security Headers** - Helmet.js security headers
- **Security Auditing** - Event logging and monitoring
- **IP-based Restrictions** - Configurable IP blocking
- **Security Dashboard** - Real-time monitoring interface

## 📋 Prerequisites

- **Node.js** (v16 or higher)
- **npm** or **yarn**
- **Docker** (optional, for containerized development)
- **Redis** (optional, for enhanced caching)

## 🛠️ Installation

### 1. Clone the Repository
```bash
git clone <repository-url>
cd <project-directory>
```

### 2. Backend Setup
```bash
cd backend
npm install
```

### 3. Environment Configuration
Create a `.env` file in the backend directory:
```env
# Server Configuration
PORT=3000
NODE_ENV=development

# Database
DATABASE_URL=./database.sqlite3

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-here
JWT_EXPIRES_IN=24h

# Redis (Optional)
REDIS_URL=redis://localhost:6379

# Security Configuration
SECURITY_AUDIT_ENABLED=true
SECURITY_MONITORING_ENABLED=true

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
RATE_LIMIT_AUTH_MAX=5
RATE_LIMIT_API_MAX=1000

# CORS
CORS_ORIGIN=http://localhost:3001
```

### 4. Database Setup
```bash
cd backend
npm run db:migrate
npm run db:seed
```

## 🚀 Running the Application

### Development Mode
```bash
cd backend
npm run dev
```

The server will start at `http://localhost:3000`

### Production Mode
```bash
cd backend
npm run build
npm start
```

### Docker Development
```bash
# Start all services
docker-compose up -d

# Start only backend
docker-compose up backend

# View logs
docker-compose logs -f backend

# Stop services
docker-compose down
```

## 📚 API Documentation

### Authentication Endpoints
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/auth/profile` - Get user profile (protected)

### User Management
- `GET /api/users` - Get all users (admin only)
- `GET /api/users/:id` - Get user by ID
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Delete user

### Security Endpoints
- `GET /api/security/dashboard` - Security monitoring dashboard
- `GET /api/security/events` - Security events log
- `GET /api/security/stats` - Security statistics

### Health Check
- `GET /health` - Application health status

## 🔒 Security Features

### Rate Limiting
The application implements multiple rate limiting tiers:
- **General**: 100 requests per 15 minutes
- **Authentication**: 5 attempts per 15 minutes
- **API**: 1000 requests per 15 minutes

### Input Sanitization
- XSS protection using DOMPurify
- NoSQL injection prevention
- Input validation and sanitization

### Security Headers
Implemented via Helmet.js:
- Content Security Policy
- X-Frame-Options
- X-Content-Type-Options
- Referrer Policy
- And more...

### Security Monitoring
Real-time monitoring of:
- Failed login attempts
- Rate limit violations
- Suspicious activities
- Security events logging

## 🐳 Docker Configuration

### Services
- **Backend** - Node.js application
- **Redis** - Caching and session storage
- **Adminer** - Database management (optional)
- **Redis Commander** - Redis management (optional)

### Docker Commands
```bash
# Build and start all services
docker-compose up --build

# Start in detached mode
docker-compose up -d

# View service logs
docker-compose logs -f [service-name]

# Stop all services
docker-compose down

# Remove volumes
docker-compose down -v
```

## 📁 Project Structure

```
.
├── backend/
│   ├── src/
│   │   ├── controllers/     # Route controllers
│   │   ├── middleware/      # Custom middleware
│   │   ├── models/          # Database models
│   │   ├── routes/          # API routes
│   │   ├── utils/           # Utility functions
│   │   ├── config/          # Configuration files
│   │   └── server.ts        # Main server file
│   ├── uploads/             # File uploads
│   ├── database.sqlite3     # SQLite database
│   ├── package.json
│   ├── tsconfig.json
│   ├── Dockerfile.dev
│   └── .dockerignore
├── docker-compose.yml       # Docker configuration
├── DOCKER.md               # Docker documentation
└── README.md               # This file
```

## 🔧 Development

### Available Scripts
```bash
# Development
npm run dev          # Start development server
npm run build        # Build for production
npm start           # Start production server

# Database
npm run db:migrate   # Run database migrations
npm run db:seed      # Seed database with sample data
npm run db:reset     # Reset database

# Testing
npm test            # Run tests
npm run test:watch  # Run tests in watch mode

# Linting
npm run lint        # Run ESLint
npm run lint:fix    # Fix ESLint issues
```

### Environment Variables
| Variable | Description | Default |
|----------|-------------|----------|
| `PORT` | Server port | `3000` |
| `NODE_ENV` | Environment | `development` |
| `DATABASE_URL` | Database path | `./database.sqlite3` |
| `JWT_SECRET` | JWT secret key | Required |
| `JWT_EXPIRES_IN` | JWT expiration | `24h` |
| `REDIS_URL` | Redis connection | `redis://localhost:6379` |
| `CORS_ORIGIN` | CORS origin | `http://localhost:3001` |

## 🚨 Security Considerations

1. **Environment Variables**: Never commit `.env` files to version control
2. **JWT Secret**: Use a strong, random JWT secret in production
3. **Database**: Secure your database with proper access controls
4. **HTTPS**: Always use HTTPS in production
5. **Rate Limiting**: Adjust rate limits based on your needs
6. **Monitoring**: Monitor security events and logs regularly

## 📊 Monitoring

### Security Dashboard
Access the security monitoring dashboard at:
`http://localhost:3000/api/security/dashboard`

### Health Check
Monitor application health at:
`http://localhost:3000/health`

### Logs
Application logs are structured and include:
- Request/response logs
- Security events
- Error tracking
- Performance metrics

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 🆘 Troubleshooting

### Common Issues

1. **Port already in use**
   ```bash
   # Find process using port 3000
   netstat -ano | findstr :3000
   # Kill the process
   taskkill /PID <process-id> /F
   ```

2. **Database connection issues**
   - Ensure the database file exists
   - Check file permissions
   - Run migrations: `npm run db:migrate`

3. **Redis connection errors**
   - Redis is optional for development
   - Install Redis or disable Redis features
   - Check Redis connection string

4. **Docker issues**
   - Ensure Docker is installed and running
   - Check Docker Compose version
   - Review Docker logs: `docker-compose logs`

### Getting Help

- Check the logs for detailed error messages
- Review the security dashboard for security-related issues
- Ensure all environment variables are properly set
- Verify all dependencies are installed

---

**Happy coding! 🎉**