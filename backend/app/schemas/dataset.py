from pydantic import BaseModel
from typing import Optional, List, Any, Dict
from datetime import datetime


class DatasetOut(BaseModel):
    id: int
    filename: str
    original_filename: str
    file_type: str
    file_size: int
    total_rows: int
    valid_rows: int
    invalid_rows: int
    status: str
    error_message: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class DatasetPreview(BaseModel):
    dataset_id: int
    columns: List[str]
    rows: List[Dict[str, Any]]
    total_rows: int
    valid_rows: int
    invalid_rows: int
    missing_columns: List[str]
    detected_columns: Dict[str, str]
