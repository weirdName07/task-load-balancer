"""
Simple script to wait for MySQL to be ready using pymysql.
It reads DB connection info from environment variables:
DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME
"""
import os
import time
import pymysql

DB_HOST = os.getenv('DB_HOST', 'localhost')
DB_PORT = int(os.getenv('DB_PORT', 3306))
DB_USER = os.getenv('DB_USER', 'root')
DB_PASSWORD = os.getenv('DB_PASSWORD', '')
DB_NAME = os.getenv('DB_NAME', '')

RETRY_DELAY = 2
MAX_RETRIES = 60

def wait_for_db():
    retries = 0
    while True:
        try:
            conn = pymysql.connect(host=DB_HOST, port=DB_PORT, user=DB_USER, password=DB_PASSWORD, database=DB_NAME or None, connect_timeout=5)
            conn.close()
            print(f"DB available at {DB_HOST}:{DB_PORT}")
            return True
        except Exception as e:
            retries += 1
            if retries >= MAX_RETRIES:
                print(f"Timed out waiting for DB after {retries} attempts: {e}")
                raise
            print(f"DB not ready yet ({retries}/{MAX_RETRIES}), retrying in {RETRY_DELAY}s...")
            time.sleep(RETRY_DELAY)

if __name__ == '__main__':
    wait_for_db()
