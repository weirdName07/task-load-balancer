#!/bin/bash

# Task Balancer Docker Startup Script
# This script helps manage Docker containers for the Task Balancer project

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Functions
print_header() {
    echo -e "${GREEN}═══════════════════════════════════════${NC}"
    echo -e "${GREEN}$1${NC}"
    echo -e "${GREEN}═══════════════════════════════════════${NC}"
}

print_info() {
    echo -e "${YELLOW}ℹ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

# Check if docker and docker-compose are installed
check_dependencies() {
    print_header "Checking Dependencies"
    
    if ! command -v docker &> /dev/null; then
        print_error "Docker is not installed. Please install Docker first."
        exit 1
    fi
    print_success "Docker found: $(docker --version)"
    
    if ! command -v docker-compose &> /dev/null; then
        print_error "Docker Compose is not installed. Please install Docker Compose first."
        exit 1
    fi
    print_success "Docker Compose found: $(docker-compose --version)"
}

# Build images
build_images() {
    print_header "Building Docker Images"
    docker-compose build
    print_success "Images built successfully"
}

# Start services
start_services() {
    print_header "Starting Services"
    docker-compose up -d
    print_info "Waiting for services to start..."
    sleep 5
    
    # Check status
    print_header "Service Status"
    docker-compose ps
}

# Stop services
stop_services() {
    print_header "Stopping Services"
    docker-compose stop
    print_success "Services stopped"
}

# Show logs
show_logs() {
    local service=$1
    print_header "Logs for $service"
    docker-compose logs -f ${service:-}
}

# Clean up
cleanup() {
    print_header "Cleanup"
    read -p "This will remove all containers, networks, and volumes. Continue? (y/N) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        docker-compose down -v
        print_success "Cleanup complete"
    else
        print_info "Cleanup cancelled"
    fi
}

# Check service health
health_check() {
    print_header "Service Health Check"
    
    # Check database
    print_info "Checking database..."
    if docker-compose exec -T db mysqladmin ping -h localhost -u root -ppassword &>/dev/null; then
        print_success "Database is healthy"
    else
        print_error "Database is not healthy"
    fi
    
    # Check backend
    print_info "Checking backend API..."
    if curl -s http://localhost:8000/health &>/dev/null; then
        print_success "Backend API is healthy"
    else
        print_error "Backend API is not healthy"
    fi
    
    # Check frontend
    print_info "Checking frontend..."
    if curl -s http://localhost:3000 &>/dev/null; then
        print_success "Frontend is healthy"
    else
        print_error "Frontend is not healthy"
    fi
}

# Show usage
show_usage() {
    cat << EOF
Usage: $0 [COMMAND]

Commands:
  build           Build Docker images
  start           Build and start all services
  stop            Stop all services
  restart         Restart all services
  logs [SERVICE]  Show logs (optional: specify service: db, server, client)
  health          Check health of all services
  status          Show status of all services
  shell [SERVICE] Access container shell (optional: specify service: db, server, client)
  clean           Remove all containers and volumes (WARNING: deletes data)
  help            Show this help message

Examples:
  $0 start              # Start all services
  $0 logs server        # Show backend logs
  $0 shell db           # Access MySQL shell
  $0 health             # Check service health

EOF
}

# Main logic
case "${1:-help}" in
    build)
        check_dependencies
        build_images
        ;;
    start)
        check_dependencies
        build_images
        start_services
        print_header "Services Started Successfully!"
        print_info "Frontend:  http://localhost:3000"
        print_info "API:       http://localhost:8000"
        print_info "API Docs:  http://localhost:8000/docs"
        print_info "Database:  http://localhost:3307 (external access)"
        ;;
    stop)
        stop_services
        ;;
    restart)
        stop_services
        sleep 2
        start_services
        ;;
    logs)
        show_logs "$2"
        ;;
    health)
        health_check
        ;;
    status)
        print_header "Service Status"
        docker-compose ps
        ;;
    shell)
        local service=${2:-server}
        case "$service" in
            db)
                print_info "Connecting to MySQL database..."
                docker exec -it task_balancer_db mysql -u app_user -p task_balancer
                ;;
            server|backend)
                print_info "Connecting to backend container..."
                docker exec -it task_balancer_server /bin/bash
                ;;
            client|frontend)
                print_info "Connecting to frontend container..."
                docker exec -it task_balancer_client /bin/sh
                ;;
            *)
                print_error "Unknown service: $service"
                echo "Available services: db, server, client"
                ;;
        esac
        ;;
    clean)
        cleanup
        ;;
    help)
        show_usage
        ;;
    *)
        print_error "Unknown command: $1"
        show_usage
        exit 1
        ;;
esac
