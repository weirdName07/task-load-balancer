"""
Database Migration Runner
This script automatically applies pending migrations to the database.
Run this on server startup or manually before running the application.
"""

import os
import sys
import glob
from datetime import datetime

# Add parent directory to path to import server modules
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from server.database import db

# Migration tracking table
MIGRATIONS_TABLE = """
CREATE TABLE IF NOT EXISTS migrations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    migration_name VARCHAR(255) NOT NULL UNIQUE,
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status ENUM('pending', 'applied', 'failed') DEFAULT 'applied'
)
"""

def init_migrations_table():
    """Create migrations tracking table if it doesn't exist."""
    try:
        db.execute_update(MIGRATIONS_TABLE)
        print("✅ Migrations table initialized")
    except Exception as e:
        print(f"❌ Error initializing migrations table: {e}")
        raise

def get_applied_migrations():
    """Get list of already applied migrations."""
    try:
        query = "SELECT migration_name FROM migrations WHERE status = 'applied'"
        results = db.execute_query(query)
        return [r['migration_name'] for r in results]
    except Exception as e:
        print(f"⚠️  Could not fetch applied migrations: {e}")
        return []

def mark_migration_applied(migration_name):
    """Mark a migration as applied."""
    try:
        query = """
            INSERT INTO migrations (migration_name, status) 
            VALUES (%s, 'applied')
            ON DUPLICATE KEY UPDATE status = 'applied', applied_at = NOW()
        """
        db.execute_insert(query, (migration_name,))
    except Exception as e:
        print(f"❌ Error marking migration as applied: {e}")
        raise

def run_migration(migration_file):
    """Run a single migration file."""
    migration_name = os.path.basename(migration_file)
    
    try:
        print(f"\n📝 Running migration: {migration_name}")
        
        with open(migration_file, 'r') as f:
            sql_content = f.read()
        
        # Split by semicolon to handle multiple SQL statements
        statements = [stmt.strip() for stmt in sql_content.split(';') if stmt.strip()]
        
        for statement in statements:
            if statement.strip().upper().startswith('--'):
                # Skip comments
                continue
            if not statement.strip():
                continue
            
            print(f"  Executing: {statement[:60]}...")
            db.execute_update(statement)
        
        mark_migration_applied(migration_name)
        print(f"✅ Migration applied: {migration_name}")
        return True
        
    except Exception as e:
        print(f"❌ Migration failed: {migration_name}")
        print(f"   Error: {e}")
        return False

def apply_migrations():
    """Apply all pending migrations."""
    print("=" * 60)
    print("🚀 Database Migration Runner")
    print("=" * 60)
    
    # Initialize migrations table
    init_migrations_table()
    
    # Get applied migrations
    applied = get_applied_migrations()
    print(f"\n📊 Already applied migrations: {len(applied)}")
    for m in applied:
        print(f"   ✅ {m}")
    
    # Find all migration files
    db_dir = os.path.dirname(os.path.abspath(__file__))
    migration_files = sorted(glob.glob(os.path.join(db_dir, 'migrate_*.sql')))
    
    if not migration_files:
        print("\n✅ No migrations to apply")
        return True
    
    print(f"\n📋 Found {len(migration_files)} migration file(s)")
    
    # Apply pending migrations
    pending_migrations = [f for f in migration_files if os.path.basename(f) not in applied]
    
    if not pending_migrations:
        print("\n✅ All migrations already applied")
        return True
    
    print(f"\n⏳ Applying {len(pending_migrations)} pending migration(s)...\n")
    
    all_success = True
    for migration_file in pending_migrations:
        if not run_migration(migration_file):
            all_success = False
    
    print("\n" + "=" * 60)
    if all_success:
        print("✅ All migrations applied successfully!")
    else:
        print("⚠️  Some migrations failed. Please check the errors above.")
    print("=" * 60)
    
    return all_success

if __name__ == "__main__":
    try:
        success = apply_migrations()
        sys.exit(0 if success else 1)
    except Exception as e:
        print(f"\n❌ Fatal error: {e}")
        sys.exit(1)
