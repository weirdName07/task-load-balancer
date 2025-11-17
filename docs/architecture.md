# System Architecture Documentation

## High-Level Architecture

The Task Load Balancer is a three-tier web application consisting of:

1. **Frontend Layer**: React-based single-page application
2. **Backend Layer**: FastAPI REST API server
3. **Data Layer**: MySQL database

## Component Diagram

![Architecture Diagram for Scheduler](assets/arch_scheduler.png)

## Data Flow Diagram

### Task Assignment Flow

```
1. User creates task
   │
   ├─► POST /api/tasks/
   │   └─► Task stored in database
   │
2. Auto-assignment triggered
   │
   ├─► POST /api/tasks/{id}/assign
   │   │
   │   ├─► Algorithm Engine
   │   │   ├─► Fetch team members
   │   │   ├─► Calculate scores
   │   │   ├─► Select best match
   │   │   └─► Return assignment result
   │   │
   │   ├─► Update task (assigned_to, status)
   │   ├─► Update member (current_task_count++)
   │   └─► Create assignment record
   │
3. Response with score breakdown
   │
   └─► Frontend displays assignment result
```

### Task Completion Flow

```
1. User marks task complete
   │
   ├─► POST /api/tasks/{id}/complete
   │   │
   │   ├─► Update task status to 'Completed'
   │   ├─► Decrease member task count
   │   ├─► Record performance history
   │   └─► Update member performance score
   │
2. Analytics updated
   │
   └─► Dashboard reflects new metrics
```

## Entity Relationship Diagram

![ER Diagram for Scheduler](assets/ER_Diagram.drawio.png)

## Technology Stack

### Frontend
- **Framework**: React 19.1.1
- **Build Tool**: Vite 7.1.7
- **Routing**: React Router DOM 6.26.2
- **HTTP Client**: Axios 1.7.7
- **Charts**: Recharts 2.12.7
- **Web Server**: Nginx (production)

### Backend
- **Framework**: FastAPI 0.115.0
- **Server**: Uvicorn 0.32.0
- **Database Driver**: PyMySQL 1.1.1
- **Validation**: Pydantic 2.9.2
- **Language**: Python 3.11

### Database
- **RDBMS**: MySQL 8.0
- **Storage**: Persistent volume (Docker)

### Infrastructure
- **Containerization**: Docker
- **Orchestration**: Docker Compose
- **CI/CD**: GitLab CI

## Sequence Diagram: Task Assignment

```
User          Frontend         Backend API      Algorithm      Database
 │                │                 │               │              │
 │ Create Task    │                 │               │              │
 ├───────────────►│                 │               │              │
 │                │ POST /api/tasks │               │              │
 │                ├────────────────►│               │              │
 │                │                 │ INSERT task   │              │
 │                │                 ├──────────────►│              │
 │                │                 │◄──────────────┤              │
 │                │◄────────────────┤               │              │
 │                │ Task Created    │               │              │
 │                │                 │               │              │
 │ Auto-Assign    │                 │               │              │
 ├───────────────►│                 │               │              │
 │                │ POST /assign    │               │              │
 │                ├────────────────►│               │              │
 │                │                 │ Get Members   │              │
 │                │                 ├──────────────►│              │
 │                │                 │◄──────────────┤              │
 │                │                 │ Calculate     │              │
 │                │                 ├──────────────►│              │
 │                │                 │ Scores        │              │
 │                │                 │◄──────────────┤              │
 │                │                 │ Update Task   │              │
 │                │                 ├──────────────►│              │
 │                │                 │ Update Member │              │
 │                │                 ├──────────────►│              │
 │                │                 │ Create Record │              │
 │                │                 ├──────────────►│              │
 │                │◄────────────────┤               │              │
 │                │ Assignment      │               │              │
 │                │ Result          │               │              │
 │◄───────────────┤                 │               │              │
```

## Deployment Architecture

### Docker Compose Services

1. **db** (MySQL)
   - Port: 3307
   - Volume: mysql_data
   - Health check enabled

2. **server** (FastAPI)
   - Port: 8000
   - Depends on: db
   - Environment: DB connection vars

3. **client** (React + Nginx)
   - Port: 3000 (80 in container)
   - Depends on: server
   - Proxies /api to server

### Network Architecture

```
┌─────────────────────────────────────────┐
│         Docker Network: app_network     │
│                                         │
│  ┌──────────┐    ┌──────────┐          │
│  │  client  │───►│  server  │          │
│  │  :80     │    │  :8000   │          │
│  └──────────┘    └────┬─────┘          │
│                       │                 │
│                  ┌────▼─────┐          │
│                  │    db    │          │
│                  │  :3307   │          │
│                  └──────────┘          │
└─────────────────────────────────────────┘
```

## Security Considerations

1. **Database**: Credentials via environment variables
2. **CORS**: Configured for specific origins
3. **Input Validation**: Pydantic models validate all inputs
4. **SQL Injection**: Parameterized queries prevent injection
5. **Container Isolation**: Each service in separate container

## Scalability

- **Horizontal Scaling**: Multiple server instances behind load balancer
- **Database**: Read replicas for analytics queries
- **Caching**: Redis for frequently accessed data (future enhancement)
- **CDN**: Static assets served via CDN (future enhancement)

