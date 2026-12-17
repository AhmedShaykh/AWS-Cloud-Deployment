from sqlalchemy.orm import declarative_base, sessionmaker;
from sqlalchemy import create_engine;
from sqlalchemy.pool import NullPool;
from dotenv import load_dotenv;
import os;

load_dotenv();

DATABASE_URL = os.getenv("DATABASE_URL");

if not DATABASE_URL:

    raise RuntimeError("DATABASE_URL Is Not Set");

DATABASE_URL = DATABASE_URL.strip().strip('"').strip("'");

print("DATABASE_URL Loaded:", bool(DATABASE_URL));

try:

    engine = create_engine(
        DATABASE_URL,
        poolclass=NullPool,
        pool_pre_ping=True,
        connect_args={ "connect_timeout": 10 }
    );

except Exception as e:

    raise RuntimeError(f"Invalid DATABASE_URL: {e}");

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False);

Base = declarative_base();

def getDb():

    db = SessionLocal();

    try:

        yield db;

    finally:

        db.close();

def initDb():

    Base.metadata.create_all(bind=engine);