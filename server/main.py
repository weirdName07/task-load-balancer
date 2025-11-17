"""FastAPI application entry point."""
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from server.database import db
from server.routers import gardens, teams, members, tasks, analytics, admin

app = FastAPI(
    title="Scheduler API Documentation",
    description="API for skill-matched task distribution system",
    version="25.11.1"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage application lifespan."""
    # Startup: connect to database
    try:
        db.connect()
        print("Database connected successfully")
    except Exception as e:
        print(f"Database connection error: {e}")
    yield
    # Shutdown: close database connection
    db.close()
    print("Database connection closed")


app.router.lifespan_context = lifespan

# Include routers
app.include_router(gardens.router, prefix="/api/gardens", tags=["gardens"])
app.include_router(teams.router, prefix="/api/teams", tags=["teams"])
app.include_router(members.router, prefix="/api/members", tags=["members"])
app.include_router(tasks.router, prefix="/api/tasks", tags=["tasks"])
app.include_router(analytics.router, prefix="/api/analytics", tags=["analytics"])
app.include_router(admin.router, prefix="/api/admin", tags=["admin"])


@app.get("/")
async def root():
    """Root endpoint."""
    return {"message": "Scheduler API", "version": "25.11.1"}


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    try:
        db.get_connection()
        return {"status": "healthy", "database": "connected"}
    except Exception as e:
        return {"status": "unhealthy", "database": "disconnected", "error": str(e)}

