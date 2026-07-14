import os

class Config:
    SECRET_KEY = 'a9bcfc7517b466ca7332d5e5fff9e0c3b1956b7444c9e173e8990ac02885f559'
    
    # MySQL Configuration
    MYSQL_HOST = 'localhost'  # Try 'localhost' instead of '127.0.0.1'
    MYSQL_USER = 'root'
    MYSQL_PASSWORD = 'hokaram512@#'  # Your MySQL password
    MYSQL_DB = 'nexus_platform'
    MYSQL_PORT = 3306
    MYSQL_UNIX_SOCKET = None
    MYSQL_CURSORCLASS = 'DictCursor'
    
    # Session settings
    SESSION_TYPE = 'filesystem'
    PERMANENT_SESSION_LIFETIME = 86400