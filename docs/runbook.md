# Runbook: Task Load Balancer

## Quick Start

### Prerequisites

- Docker and Docker Compose installed
- Git installed
- 4GB+ RAM available
- Ports 3000, 8000, 3306 available

### Initial Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd scheduler
   ```

2. **Start all services**
   ```bash
   docker-compose up -d
   ```

3. **Verify services are running**
   ```bash
   docker-compose ps
   ```

4. **Check service health**
   ```bash
   # Backend health
   curl http://your-ip:8000/health
   
   # Frontend
   curl http://your-ip:3000
   ```

5. **Access the application**
   - Frontend: http://your-ip:3000
   - Backend API: http://your-ip:8000
   - API Docs: http://your-ip:8000/docs

## Environment Configuration

### Environment Variables

Create a `.env` file in the root directory (optional, defaults provided):

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=3306
DB_USER=app_user
DB_PASSWORD=app_password
DB_NAME=task_balancer

# API Configuration
API_URL=http://your-ip:8000
```

### Docker Compose Environment

The `docker-compose.yml` file sets default values. Override by:
1. Creating `.env` file
2. Modifying `docker-compose.yml` environment section
3. Using `-e` flags with docker-compose

## Service Management

### Start Services

```bash
# Start all services
docker-compose up -d

# Start specific service
docker-compose up -d db
docker-compose up -d server
docker-compose up -d client
```

### Stop Services

```bash
# Stop all services
docker-compose down

# Stop and remove volumes (WARNING: deletes data)
docker-compose down -v
```

### View Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f server
docker-compose logs -f db
docker-compose logs -f client

# Last 100 lines
docker-compose logs --tail=100 server
```

### Restart Services

```bash
# Restart all
docker-compose restart

# Restart specific service
docker-compose restart server
```

## Database Management

### Access Database

```bash
# Using Docker
docker-compose exec db mysql -u app_user -papp_password task_balancer

# Using MySQL client (if installed)
mysql -h localhost -P 3306 -u app_user -papp_password task_balancer
```

### Initialize Database

The database is automatically initialized on first start via `db/Tables.sql`. To reinitialize:

```bash
# Stop and remove volumes
docker-compose down -v

# Start again (will run init script)
docker-compose up -d db
```

### Backup Database

```bash
# Create backup
docker-compose exec db mysqldump -u app_user -papp_password task_balancer > backup.sql

# Restore backup
docker-compose exec -T db mysql -u app_user -papp_password task_balancer < backup.sql
```

### Reset Database

```bash
# WARNING: This deletes all data
docker-compose down -v
docker-compose up -d db
# Wait for initialization
sleep 10
docker-compose up -d
```

## Troubleshooting

### Service Won't Start

**Problem**: Container exits immediately

**Solutions**:
1. Check logs: `docker-compose logs <service>`
2. Verify ports not in use: `netstat -tuln | grep <port>`
3. Check Docker resources: `docker system df`
4. Verify environment variables

### Database Connection Errors

**Problem**: Backend can't connect to database

**Solutions**:
1. Verify database is running: `docker-compose ps db`
2. Check database health: `docker-compose exec db mysqladmin ping -h localhost -u root -ppassword`
3. Verify environment variables match
4. Check network: `docker network ls`
5. Restart database: `docker-compose restart db`

### Frontend Can't Reach Backend

**Problem**: API calls fail from frontend

**Solutions**:
1. Verify backend is running: `curl http://your-ip:8000/health`
2. Check CORS configuration in `server/main.py`
3. Verify nginx proxy config in `client/nginx.conf`
4. Check browser console for errors
5. Verify API_URL environment variable

### Algorithm Not Assigning Tasks

**Problem**: Task assignment fails

**Solutions**:
1. Check team has active members: Query `team_members` table
2. Verify algorithm config: Check `algorithm_config` table
3. Check member skills match requirements
4. Review assignment logs in backend logs
5. Verify minimum skill match threshold

### Performance Issues

**Problem**: Slow response times

**Solutions**:
1. Check database performance: `docker-compose exec db mysqladmin processlist`
2. Review query logs
3. Check container resources: `docker stats`
4. Verify indexes on database tables
5. Consider increasing container memory

## Health Checks

### Service Health Endpoints

```bash
# Backend health
curl http://your-ip:8000/health

# Expected response:
# {"status":"healthy","database":"connected"}
```

### Database Health

```bash
# Check database
docker-compose exec db mysqladmin ping -h localhost -u root -ppassword

# Check database status
docker-compose exec db mysql -u root -ppassword -e "SHOW DATABASES;"
```

### Container Health

```bash
# Check all containers
docker-compose ps

# Check specific container
docker inspect <container_name> | grep Health -A 10
```

## Monitoring

### View Resource Usage

```bash
# Container stats
docker stats

# Specific container
docker stats task_balancer_server
```

### Application Metrics

Access analytics via:
- Frontend: http://your-ip:3000/analytics
- Backend API: http://your-ip:8000/api/admin/stats

### Database Metrics

```bash
# Connection count
docker-compose exec db mysql -u root -ppassword -e "SHOW PROCESSLIST;"

# Table sizes
docker-compose exec db mysql -u root -ppassword -e "SELECT table_name, ROUND(((data_length + index_length) / 1024 / 1024), 2) AS 'Size (MB)' FROM information_schema.TABLES WHERE table_schema = 'task_balancer';"
```

## Maintenance Tasks

### Regular Maintenance

1. **Weekly**: Review logs for errors
2. **Monthly**: Backup database
3. **Quarterly**: Update dependencies
4. **As needed**: Clean up old task records

### Log Rotation

Docker handles log rotation. To configure:

```yaml
# Add to docker-compose.yml
logging:
  driver: "json-file"
  options:
    max-size: "10m"
    max-file: "3"
```

### Dependency Updates

```bash
# Backend
cd server
pip list --outdated
pip install --upgrade <package>

# Frontend
cd client
npm outdated
npm update
```

## Development Setup

### Local Development (Without Docker)

1. **Backend**:
   ```bash
   cd server
   pip install -r ../requirements.txt
   uvicorn server.main:app --reload
   ```

2. **Frontend**:
   ```bash
   cd client
   npm install
   npm run dev
   ```

3. **Database**: Use Docker or local MySQL instance

### Running Tests

```bash
# Install test dependencies
pip install pytest pytest-cov

# Run tests
pytest server/tests/ -v --cov=server

# With coverage report
pytest server/tests/ -v --cov=server --cov-report=html
```

## Common Commands Reference

```bash
# Start everything
docker-compose up -d

# Stop everything
docker-compose down

# View logs
docker-compose logs -f

# Rebuild after code changes
docker-compose up -d --build

# Execute command in container
docker-compose exec server bash
docker-compose exec db mysql -u app_user -papp_password task_balancer

# View container status
docker-compose ps

# Clean up
docker-compose down -v
docker system prune -a
```

## Support and Escalation

### Log Locations

- Application logs: `docker-compose logs`
- Database logs: `docker-compose logs db`
- Container logs: `/var/lib/docker/containers/`

### Useful Debugging Commands

```bash
# Check network connectivity
docker-compose exec server ping db

# Check DNS resolution
docker-compose exec server nslookup db

# View environment variables
docker-compose exec server env

# Check file permissions
docker-compose exec server ls -la
```

## Emergency Procedures

### Complete System Reset

```bash
# Stop all services
docker-compose down -v

# Remove all containers and volumes
docker system prune -a --volumes

# Rebuild from scratch
docker-compose build --no-cache
docker-compose up -d
```

### Database Recovery

```bash
# Stop services
docker-compose stop server client

# Backup current state
docker-compose exec db mysqldump -u root -ppassword task_balancer > recovery_backup.sql

# Restore from backup
docker-compose exec -T db mysql -u root -ppassword task_balancer < recovery_backup.sql

# Restart services
docker-compose start server client
```

