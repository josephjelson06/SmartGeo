# Smart Tourist Safety Monitoring System - API Documentation

## Overview

This document provides comprehensive information about the Smart Tourist Safety Monitoring System API, including authentication, endpoints, and usage examples.

## API Documentation Access

### Swagger UI (Interactive Documentation)
- **URL**: `http://localhost:3000/api-docs`
- **Description**: Interactive API documentation with the ability to test endpoints directly
- **Features**:
  - Try out API endpoints with real requests
  - View request/response schemas
  - Authentication testing
  - Response examples

### OpenAPI Specification (JSON)
- **URL**: `http://localhost:3000/api-docs.json`
- **Description**: Raw OpenAPI 3.0 specification in JSON format
- **Use Cases**:
  - Import into API testing tools (Postman, Insomnia)
  - Generate client SDKs
  - Integration with CI/CD pipelines

## Authentication

The API uses JWT (JSON Web Tokens) for authentication with two types of tokens:

### Bearer Token Authentication
```http
Authorization: Bearer <your-jwt-token>
```

### API Key Authentication (Service-to-Service)
```http
X-API-Key: <your-api-key>
```

### Getting Started with Authentication

1. **Register a new user**:
   ```bash
   curl -X POST http://localhost:3000/api/auth/register \
     -H "Content-Type: application/json" \
     -d '{
       "email": "tourist@example.com",
       "password": "SecurePass123!",
       "name": "John Doe",
       "role": "tourist"
     }'
   ```

2. **Login to get tokens**:
   ```bash
   curl -X POST http://localhost:3000/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{
       "email": "tourist@example.com",
       "password": "SecurePass123!"
     }'
   ```

3. **Use the access token for authenticated requests**:
   ```bash
   curl -X GET http://localhost:3000/api/user/profile \
     -H "Authorization: Bearer <your-access-token>"
   ```

## API Endpoints Overview

### Authentication Endpoints
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/forgot-password` - Request password reset
- `POST /api/auth/reset-password` - Reset password with token
- `POST /api/auth/logout` - Logout user

### User Management
- `GET /api/user/profile` - Get user profile
- `PUT /api/user/profile` - Update user profile
- `POST /api/user/change-password` - Change password
- `GET /api/user/emergency-contacts` - Get emergency contacts
- `POST /api/user/emergency-contacts` - Add emergency contact

### Location Tracking
- `POST /api/location/update` - Update user location
- `GET /api/location/history` - Get location history
- `GET /api/location/current` - Get current location
- `DELETE /api/location/history` - Clear location history

### Emergency Services
- `POST /api/emergency/alert` - Create emergency alert
- `GET /api/emergency/alerts` - Get emergency alerts
- `PATCH /api/emergency/alerts/:id/status` - Update alert status
- `POST /api/emergency/panic` - Trigger panic button

### Geofencing
- `GET /api/geofence/zones` - Get geofence zones
- `POST /api/geofence/check` - Check if location is in geofence
- `GET /api/geofence/alerts` - Get geofence alerts

### Notifications
- `GET /api/notifications` - Get user notifications
- `PATCH /api/notifications/:id/read` - Mark notification as read
- `POST /api/notifications/preferences` - Update notification preferences

### Digital Identity
- `POST /api/digital-id/create` - Create digital identity
- `GET /api/digital-id/verify` - Verify digital identity
- `PUT /api/digital-id/update` - Update digital identity

## Rate Limiting

The API implements rate limiting to ensure fair usage:

- **Global Rate Limit**: 1000 requests per 15 minutes (production)
- **Authentication Endpoints**: 5 requests per 15 minutes
- **Emergency Endpoints**: Higher limits for critical operations
- **General Endpoints**: Standard rate limiting applies

### Rate Limit Headers
```http
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1640995200
```

## Error Handling

The API uses standard HTTP status codes and returns consistent error responses:

### Error Response Format
```json
{
  "error": "ValidationError",
  "message": "Invalid input data",
  "details": {
    "field": "email",
    "issue": "Invalid email format"
  },
  "timestamp": "2024-01-15T10:30:00Z"
}
```

### Common HTTP Status Codes
- `200` - Success
- `201` - Created
- `400` - Bad Request (validation errors)
- `401` - Unauthorized (authentication required)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found
- `409` - Conflict (resource already exists)
- `429` - Too Many Requests (rate limited)
- `500` - Internal Server Error

## Data Models

### User
```json
{
  "id": "uuid",
  "email": "string",
  "name": "string",
  "role": "tourist|guide|admin|emergency_responder",
  "digitalId": "string",
  "isActive": "boolean",
  "createdAt": "datetime",
  "updatedAt": "datetime"
}
```

### Emergency Alert
```json
{
  "id": "uuid",
  "userId": "uuid",
  "type": "medical|security|natural_disaster|accident|other",
  "severity": "low|medium|high|critical",
  "status": "active|acknowledged|resolved|cancelled",
  "latitude": "number",
  "longitude": "number",
  "description": "string",
  "createdAt": "datetime"
}
```

### Location
```json
{
  "id": "uuid",
  "userId": "uuid",
  "latitude": "number",
  "longitude": "number",
  "accuracy": "number",
  "timestamp": "datetime"
}
```

## Testing the API

### Using Swagger UI
1. Navigate to `http://localhost:3000/api-docs`
2. Click "Authorize" and enter your JWT token
3. Expand any endpoint and click "Try it out"
4. Fill in the required parameters
5. Click "Execute" to make the request

### Using cURL
```bash
# Get user profile
curl -X GET http://localhost:3000/api/user/profile \
  -H "Authorization: Bearer <your-token>" \
  -H "Content-Type: application/json"

# Create emergency alert
curl -X POST http://localhost:3000/api/emergency/alert \
  -H "Authorization: Bearer <your-token>" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "medical_emergency",
    "severity": "high",
    "latitude": 40.7128,
    "longitude": -74.0060,
    "description": "Tourist needs medical assistance"
  }'
```

### Using Postman
1. Import the OpenAPI specification from `http://localhost:3000/api-docs.json`
2. Set up authentication in the collection settings
3. Use the generated requests to test endpoints

## Security Considerations

### Authentication Security
- JWT tokens expire after 1 hour (configurable)
- Refresh tokens expire after 7 days (configurable)
- Passwords must meet complexity requirements
- Account lockout after failed login attempts

### API Security
- HTTPS required in production
- CORS configured for allowed origins
- Request size limits enforced
- SQL injection protection
- XSS protection headers
- Rate limiting and DDoS protection

### Data Privacy
- Location data is encrypted at rest
- Personal information is anonymized in logs
- GDPR compliance for data deletion
- Emergency data retention policies

## Development Environment Setup

### Prerequisites
- Node.js 18+
- PostgreSQL 13+
- Redis (optional, for caching)

### Environment Variables
```bash
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/tourist_safety

# JWT
JWT_SECRET=your-super-secret-jwt-key
JWT_EXPIRES_IN=1h
REFRESH_TOKEN_EXPIRES_IN=7d

# Redis (optional)
REDIS_ENABLED=true
REDIS_HOST=localhost
REDIS_PORT=6379

# Server
PORT=3000
NODE_ENV=development
FRONTEND_URL=http://localhost:3001
```

### Starting the Server
```bash
# Install dependencies
npm install

# Run database migrations
npm run migrate

# Start development server
npm run dev

# Access API documentation
open http://localhost:3000/api-docs
```

## Production Deployment

### Environment Configuration
- Set `NODE_ENV=production`
- Use strong JWT secrets
- Configure proper CORS origins
- Enable HTTPS
- Set up monitoring and logging

### Health Checks
- `GET /health` - Basic health check
- `GET /api/health` - Detailed API health status

### Monitoring
- API response times
- Error rates
- Authentication failures
- Emergency alert response times
- Database connection status

## Support and Contributing

### Getting Help
- Check the Swagger documentation at `/api-docs`
- Review this documentation
- Check server logs for detailed error information

### API Versioning
- Current version: v1
- Breaking changes will increment major version
- Backward compatibility maintained when possible

### Contributing
- Follow OpenAPI 3.0 specification
- Add Swagger documentation for new endpoints
- Include request/response examples
- Update this documentation for API changes

---

**Last Updated**: January 2024  
**API Version**: 1.0.0  
**Documentation Version**: 1.0.0