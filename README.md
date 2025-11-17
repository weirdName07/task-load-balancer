# Task Load Balancer

A web application for intelligently distributing tasks among team members based on workload, availability, performance, and skill matching.

## Features

- **Garden & Team Management**: Organize teams into gardens with hierarchical structure
- **Team Member Management**: Add, edit, and manage team members with skills and metrics
- **Intelligent Task Assignment**: Automatically assign tasks using skill-matched algorithm
- **Analytics Dashboard**: Visualize workload distribution and fairness metrics
- **Admin Controls**: Configure algorithm parameters and system settings

## Tech Stack

- **Frontend**: React 19.1.1, Vite, Recharts
- **Backend**: FastAPI 0.115.0, Python 3.11
- **Database**: MySQL 8.0
- **Containerization**: Docker, Docker Compose

## Quick Start

### Prerequisites

- Docker and Docker Compose installed
- Ports 3000, 8000, 3307 available (3307 for database to avoid conflict with local MySQL)

### Running with Docker (Recommended)

The easiest way to run the entire application is using Docker Compose:

1. **Build and start all services**:
   ```bash
   cd scheduler
   docker compose down
   docker compose up
   ```
   
   This will:
   - Start MySQL database (port 3307)
   - Build and start FastAPI server (port 8000)
   - Build and start React client (port 3000)
   - Automatically run database migrations

2. **Verify services are running**:
   ```bash
   docker compose ps
   ```
   
   All three services should show `Up` status.

3. **Access the application**:
   - **From localhost**:
     - Frontend: http://localhost:3000
     - API: http://localhost:8000
     - API Docs: http://localhost:8000/docs
   
   - **From other devices on the network**:
     - Find your machine's IP address:
       ```bash
       hostname -I  # Linux/Mac
       ipconfig     # Windows
       ```
     - Access from another device using:
       - Frontend: http://<your-ip>:3000
       - API: http://<your-ip>:8000
     - Example: If your IP is `192.168.1.100`, visit http://192.168.1.100:3000

4. **View logs**:
   ```bash
   # All services
   docker compose logs -f
   
   # Specific service
   docker compose logs -f server  # FastAPI
   docker compose logs -f client  # React/Nginx
   docker compose logs -f db      # MySQL
   ```

5. **Stop all services**:
   ```bash
   docker compose down
   ```
   
   To also remove the database volume:
   ```bash
   docker compose down -v
   ```

### Development Mode

For live code reloading during development, use the override compose file (automatically applied):

```bash
docker compose up -d --build
```

This will:
- Mount source code volumes so changes are reflected immediately
- Run FastAPI with `--reload` flag
- Run React with Vite dev server (but served through nginx in production mode)

### Troubleshooting Docker

**Database not initializing:**
- Check db logs: `docker compose logs db`
- Ensure port 3307 is not in use: `lsof -i :3307`

**Server fails to start:**
- Check if migrations passed: `docker compose logs server | grep -i migration`
- Verify DB connection: `docker compose exec server curl -s http://localhost:8000/health`

**Client shows blank page:**
- Clear browser cache or open in incognito mode
- Check client logs: `docker compose logs client`
- Verify API connection: `curl http://localhost:8000/health`

**Analytics or other features not loading from other devices on network:**
- Ensure you're using the correct machine IP, not localhost: `hostname -I`
- Check that ports 3000 and 8000 are accessible from the other device
- Verify firewall is not blocking these ports
- Test direct API access: `curl http://<your-ip>:8000/api/gardens/overview/all/analytics`
- If nginx shows "502 Bad Gateway", ensure server container is healthy: `docker compose ps | grep server`

**Cross-network access issues:**
- The nginx configuration now accepts all hostnames (using `server_name _`)
- Client automatically detects the correct API URL from browser's IP address
- If still having issues, test from command line first:
  ```bash
  # From another device on network
  curl http://<host-ip>:8000/health
  curl http://<host-ip>:8000/api/gardens/
  ```

**Ports already in use:**
- Edit `docker compose.yml` to change host ports (e.g., `"8001:8000"` instead of `"8000:8000"`)

**Permission issues on Linux:**
- Ensure Docker daemon is running: `sudo systemctl start docker`
- Add your user to docker group (optional): `sudo usermod -aG docker $USER && newgrp docker`

### Production Mode

For production deployments without source mounts:

```bash
docker compose -f docker compose.yml build
docker compose -f docker compose.yml up -d
```

This builds images with static code (no hot reload).

### Running without Docker

If you prefer to run locally without Docker:

**Backend**:
```bash
cd scheduler
pip install -r requirements.txt
python3 -m uvicorn server.main:app --reload --port 8000
```

**Frontend** (in another terminal):
```bash
cd scheduler/client
npm install
npm run dev
```

**Database** (requires MySQL 8.0):
- Create database `task_balancer` and import `db/Tables.sql`
- Update `DB_HOST`, `DB_USER`, `DB_PASSWORD` in `.env`



4. **Access the application**:
   - Frontend: http://your-ip:3000
   - Backend API: http://your-ip:8000
   - API Documentation: http://your-ip:8000/docs
   - Database: http://your-ip:3307 (external access, if needed)

5. **View logs**:
   ```bash
   # All services
   docker compose logs -f
   
   # Specific service
   docker compose logs -f server
   ./docker-start.sh logs server
   ```

### Docker Services

The application consists of three containerized services:

- **db** (MySQL 8.0): Database server
  - Port: 3307 (host) → 3306 (container)
  - Auto-initializes with schema from `db/Tables.sql`
  - Data persisted in Docker volume `mysql_data`
  - Note: Uses port 3307 on host to avoid conflict with local MySQL on 3306

- **server** (FastAPI): Backend API
  - Port: 8000
  - Connects to `db` service via Docker network
  - Environment variables configured in `docker-compose.yml`

- **client** (React + Nginx): Frontend
  - Port: 3000 (mapped to nginx port 80)
  - Uses nginx to proxy API requests to backend
  - Built with Vite and served via nginx

### Docker Management

**Stop the application**:
```bash
docker compose down
# or
./docker-start.sh stop
```

**Restart services**:
```bash
docker compose restart
# or
./docker-start.sh restart
```

**Remove everything (including volumes)**:
```bash
docker compose down -v
# or
./docker-start.sh clean
```

**Access container shells**:
```bash
# Database shell
./docker-start.sh shell db

# Backend shell
./docker-start.sh shell server

# Frontend shell
./docker-start.sh shell client
```

### Environment Variables

For **local development** (without Docker), create a `.env` file:
```bash
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=hello123
DB_NAME=task_balancer
VITE_API_URL=http://localhost:8000
```

For **Docker**, environment variables are set in `docker-compose.yml`. The frontend uses relative URLs (via nginx proxy) when `VITE_API_URL` is empty.

## Project Structure

```
/task-load-balancer
├── /client                   # React frontend
├── /server                   # FastAPI backend
├── /db                       # SQL schema and migrations
├── /docs                     # Documentation
│   ├── architecture.md       # System architecture
│   ├── algorithms.md         # Algorithm documentation
│   ├── k8s_deployment.md    # Kubernetes deployment
│   ├── test_plan.md          # Test scenarios
│   ├── asset_page.md         # Asset documentation
│   └── runbook.md           # Operations guide
├── docker-compose.yml
├── Dockerfile.client
├── Dockerfile.server
├── Dockerfile.db
└── README.md
```

## Ports

- **3000**: Frontend (React + Nginx)
- **8000**: Backend API (FastAPI)
- **3307**: Database (MySQL) - external access (3306 inside container)

## Development

### Backend Development

```bash
cd server
pip install -r ../requirements.txt
uvicorn server.main:app --reload
```

### Frontend Development

```bash
cd client
npm install
npm run dev
```

### Running Tests

```bash
# Install test dependencies
pip install pytest pytest-cov

# Run tests
pytest server/tests/ -v --cov=server --cov-report=html
```

## Algorithm

The system uses a **Skill-Matched Task Distribution** algorithm that considers:
- Availability status (0.0 - 1.0)
- Performance score (0.0 - 1.0)
- Current workload (task count)
- Skill matching (required vs. member skills)

Formula: `score = (availability × w1 + performance × w2 - tasks × w3) × skill_match_factor`

See [algorithms.md](docs/algorithms.md) for detailed documentation.

## Database

The database is automatically initialized on first start with:
- 3 Gardens (Vibe Experience, Vibe Development, Software Agents)
- 37 Teams across gardens
- ~80 Team Members with skills and metrics
- Sample tasks and performance history

## API Endpoints

- `GET /api/gardens/` - List all gardens
- `GET /api/teams/` - List teams (filter by garden)
- `GET /api/members/` - List team members (filter by team)
- `POST /api/tasks/` - Create task
- `POSTerDiagram
    GARDENS {
        INT id PK
        TEXT name
        TEXT exec_sponsor
        TEXT description
        BOOLEAN active
    }

    TEAMS {
        INT id PK
        INT garden_id FK
        TEXT name
        TEXT thread
        INT team_lead_id FK
        INT budgeted_headcount
        INT actual_headcount
        BOOLEAN active
    }

    TEAM_MEMBERS {
        INT id PK
        INT team_id FK
        TEXT name
        DECIMAL availability_status
        INT current_task_count
        DECIMAL performance_score
        DATETIME last_task_assigned
        BOOLEAN active
    }

    MEMBER_SKILLS {
        INT member_id FK
        TEXT skill_name
    }

    TASKS {
        INT id PK
        TEXT title
        TEXT description
        TEXT priority
        TEXT status
        INT assigned_to FK
        INT team_id FK
        DATETIME created_at
        DATETIME assigned_at
        DATETIME completed_at
        DECIMAL estimated_hours
    }

    TASK_ASSIGNMENTS {
        INT id PK
        INT task_id FK
        INT member_id FK
        INT team_id FK
        DATETIME assigned_at
        TEXT algorithm_used
        JSON score_breakdown
    }

    PERFORMANCE_HISTORY {
        INT id PK
        INT member_id FK
        INT task_id FK
        DECIMAL completion_time_hours
        DECIMAL quality_score
        DATETIME recorded_at
    }

    ALGORITHM_CONFIG {
        TEXT key PK
        TEXT value
    }

    %% Relationships
    GARDENS ||--o{ TEAMS : "contains"
    TEAMS ||--o{ TEAM_MEMBERS : "has"
    TEAM_MEMBERS ||--o{ MEMBER_SKILLS : "has skills"
    TEAMS ||--o{ TASKS : "manages"
    TEAM_MEMBERS ||--o{ TASKS : "assigned to"
    TASKS ||--o{ TASK_ASSIGNMENTS : "logged in"
    TEAM_MEMBERS ||--o{ PERFORMANCE_HISTORY : "recorded in"
    TASKS ||--o{ PERFORMANCE_HISTORY : "evaluated for"
 /api/tasks/{id}/assign` - Auto-assign task
- `GET /api/analytics/workload/{team_id}` - Workload analytics
- `GET /api/analytics/fairness/{team_id}` - Fairness metrics
- `GET /api/admin/config` - Algorithm configuration

Full API documentation available at http://your-ip:8000/docs

## Documentation

- [Architecture](docs/architecture.md) - System design and components
- [Algorithms](docs/algorithms.md) - Load balancing algorithm details
- [Test Plan](docs/test_plan.md) - Testing scenarios and coverage
- [Runbook](docs/runbook.md) - Operations and troubleshooting
- [K8s Deployment](docs/k8s_deployment.md) - Kubernetes deployment guide
- [Asset Page](docs/asset_page.md) - Complete asset documentation

## CI/CD

GitLab CI pipeline includes:
- Dependency installation and linting
- Test execution with coverage reports
- Docker image building
- Deployment simulation

Coverage reports available as CI artifacts.

## License

MIT Open License

## Support

For issues and questions, please refer to:
- Documentation in `/docs` directory
- API documentation at http://your-ip:8000/docs
- GitLab Issues for bug reports
