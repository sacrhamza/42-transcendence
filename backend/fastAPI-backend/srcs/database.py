import os

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

# DATABASE_URL = os.getenv("POSTGRES_URL")
# if DATABASE_URL is None:
#     raise RuntimeError("couldn't get database url")


def get_secret(secret_name: str) -> str:
    """Reads a Docker secret from /run/secrets/, if it fails it searches for the environment variable."""
    secret_path = f"/run/secrets/{secret_name}"
    if os.path.exists(secret_path):
        with open(secret_path, "r") as f:
            return f.read().strip()
    env_var = os.getenv(secret_name)
    if env_var is None:
        raise RuntimeError(f"failed to find secret: {secret_name}")
    return env_var

def set_engine():
    DB_USER = get_secret("suf_user")
    DB_PASSWORD = get_secret("suf_password")
    DB_NAME = get_secret("POSTGRES_DB")
    DB_HOST = get_secret("DB_HOST")
    DB_PORT = get_secret("POSTGRES_PORT")

    DATABASE_URL = (
        f"postgresql+psycopg://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
    )
    engine = create_engine(DATABASE_URL, pool_pre_ping=True)
    return engine;

engine = set_engine()

SessionLocal = sessionmaker(autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db    # keeps the session wokring
    finally:
        db.close()  # kadoz hna fach katsali dakchi li bghiti tdir, awla katra chi exception
