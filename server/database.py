"""Database connection and configuration."""
import os
from typing import Optional
import pymysql
from pymysql.cursors import DictCursor
from dotenv import load_dotenv

load_dotenv()

# Database configuration
DB_CONFIG = {
    'host': os.getenv('DB_HOST', '127.0.0.1'),
    'port': int(os.getenv('DB_PORT', 3306)),
    'user': os.getenv('DB_USER', 'root'),
    'password': os.getenv('DB_PASSWORD', ''),
    'database': os.getenv('DB_NAME', 'task_balancer'),
    'charset': 'utf8mb4',
    'cursorclass': DictCursor,
    'autocommit': True
}


class Database:
    """Database connection manager."""
    
    def __init__(self):
        self.connection: Optional[pymysql.Connection] = None
    
    def connect(self):
        """Establish database connection."""
        try:
            self.connection = pymysql.connect(**DB_CONFIG)
            return self.connection
        except Exception as e:
            raise Exception(f"Database connection failed: {str(e)}")
    
    def get_connection(self):
        """Get or create database connection."""
        if self.connection is None or not self.connection.open:
            self.connect()
        return self.connection
    
    def close(self):
        """Close database connection."""
        if self.connection and self.connection.open:
            self.connection.close()
            self.connection = None
    
    def execute_query(self, query: str, params: tuple = None):
        """Execute a SELECT query and return results."""
        conn = self.get_connection()
        with conn.cursor() as cursor:
            cursor.execute(query, params)
            return cursor.fetchall()
    
    def execute_update(self, query: str, params: tuple = None):
        """Execute an INSERT/UPDATE/DELETE query."""
        conn = self.get_connection()
        with conn.cursor() as cursor:
            cursor.execute(query, params)
            return cursor.rowcount
    
    def execute_insert(self, query: str, params: tuple = None):
        """Execute an INSERT query and return last insert ID."""
        conn = self.get_connection()
        with conn.cursor() as cursor:
            cursor.execute(query, params)
            return cursor.lastrowid


# Global database instance
db = Database()

