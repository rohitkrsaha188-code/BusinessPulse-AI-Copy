from pydantic_settings import BaseSettings
from typing import List
import os


class Settings(BaseSettings):
    APP_ENV: str = "development"
    APP_SECRET_KEY: str = "dev-secret-key-change-in-production"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    ALGORITHM: str = "HS256"

    DATABASE_URL: str = "sqlite:///./businesspulse.db"

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-1.5-flash"

    ADMIN_EMAIL: str = "admin@businesspulse.dev"
    ADMIN_PASSWORD: str = "ChangeMe123!"
    ADMIN_NAME: str = "Platform Admin"

    FILE_STORAGE: str = "local"          # local | s3 (S3 works for AWS S3 and Supabase Storage)
    AWS_S3_BUCKET: str = ""              # Supabase: bucket name, e.g. business-files
    AWS_ACCESS_KEY_ID: str = ""           # Supabase: S3 access key from Storage settings
    AWS_SECRET_ACCESS_KEY: str = ""       # Supabase: S3 secret key
    AWS_REGION: str = "us-east-1"
    S3_ENDPOINT_URL: str = ""             # Supabase: https://<project-ref>.supabase.co/storage/v1/s3

    ALLOWED_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    MAX_UPLOAD_SIZE_MB: int = 50

    @property
    def allowed_origins_list(self) -> List[str]:
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",")]

    @property
    def upload_dir(self) -> str:
        path = os.path.join(os.path.dirname(__file__), "..", "..", "uploads")
        os.makedirs(path, exist_ok=True)
        return os.path.abspath(path)

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
