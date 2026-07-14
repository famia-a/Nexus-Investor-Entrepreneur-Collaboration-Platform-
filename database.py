import pymysql
from pymysql.cursors import DictCursor
from config import Config
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class Database:
    def __init__(self):
        self.host = Config.MYSQL_HOST
        self.user = Config.MYSQL_USER
        self.password = Config.MYSQL_PASSWORD
        self.database = Config.MYSQL_DB
        self.port = Config.MYSQL_PORT
    
    def get_connection(self):
        try:
            connection = pymysql.connect(
                host=self.host,
                user=self.user,
                password=self.password,
                database=self.database,
                port=self.port,
                cursorclass=DictCursor,
                autocommit=True,
                unix_socket=None,
                connect_timeout=5
            )
            logger.info("✅ Database connected successfully")
            return connection
        except Exception as e:
            logger.error(f"❌ Database connection error: {e}")
            return None
    
    def execute_query(self, query, params=None):
        connection = self.get_connection()
        if not connection:
            return None
        try:
            with connection.cursor() as cursor:
                cursor.execute(query, params or ())
                result = cursor.fetchall()
                return result
        except Exception as e:
            logger.error(f"❌ Query execution error: {e}")
            return None
        finally:
            connection.close()
    
    def execute_insert(self, query, params=None):
        connection = self.get_connection()
        if not connection:
            return None
        try:
            with connection.cursor() as cursor:
                cursor.execute(query, params or ())
                connection.commit()
                
                # For UUID inserts, get the last inserted ID differently
                # Try to get the last inserted ID
                cursor.execute("SELECT LAST_INSERT_ID() as id")
                result = cursor.fetchone()
                if result and result['id'] > 0:
                    return result['id']
                else:
                    # For UUID, we return True to indicate success
                    return True
        except Exception as e:
            logger.error(f"❌ Insert error: {e}")
            logger.error(f"   Query: {query[:200]}")
            return None
        finally:
            connection.close()

db = Database()