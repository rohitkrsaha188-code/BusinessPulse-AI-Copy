"""
upload_service.py
Handles file parsing, column mapping, validation, and database persistence.
"""
from __future__ import annotations

import os
import re
import uuid
import logging
from typing import Dict, List, Optional, Tuple, Any
from datetime import date

import pandas as pd
import numpy as np
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.dataset import Dataset, DatasetStatus
from app.models.sale import Sale

logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {".csv", ".xlsx", ".xls"}
MAX_FILE_SIZE = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024

# Canonical column name -> list of likely header variants (case-insensitive)
COLUMN_ALIASES: Dict[str, List[str]] = {
    "order_id": [
        "order id", "order_id", "orderid", "transaction id", "transaction_id",
        "sale id", "invoice id", "invoice number", "invoice no", "receipt id",
        "bill no", "bill number", "voucher no", "txn id", "ref no", "reference number",
    ],
    "order_date": [
        "order date", "order_date", "orderdate", "date", "sale date", "sales date",
        "transaction date", "purchase date", "invoice date", "order dt",
        "bill date", "voucher date", "txn date", "entry date", "booking date",
        "created date", "created at", "timestamp",
    ],
    "product_name": [
        "product name", "product_name", "product", "item", "item name",
        "description", "sku", "product title",
        "product / service", "product/service", "service", "item description",
        "goods", "particulars", "product service",
    ],
    "category": [
        "category", "product category", "product_category", "type", "segment",
        "department", "product group", "group",
        "product type", "item type", "service type", "business type", "industry",
    ],
    "quantity": [
        "quantity", "qty", "units", "units sold", "unit sold", "pieces", "pcs",
        "no of units",
        "no of items", "number of units", "nos", "count",
    ],
    "unit_price": [
        "unit price", "unit_price", "price", "price per unit", "selling price",
        "rate", "mrp",
        "unit price (rs)", "unit price (inr)", "price (rs)", "selling rate", "sp",
        "unit price (₹)",
    ],
    "revenue": [
        "revenue", "total sales", "total_sales", "sales", "total revenue",
        "total amount", "amount", "net sales", "gross revenue", "gross sales",
        "turnover", "sales amount", "order amount", "grand total", "subtotal",
        "line total", "value",
        "total billed amount", "billed amount", "invoice amount",
        "total amount billed", "net amount", "gross amount",
        "total sales (rs)", "total sales (inr)", "net sales (₹)", "total sales (₹)",
        "income", "earnings", "receipts", "total income", "sales value",
        "billing amount",
    ],
    "cost": [
        "cost", "total cost", "cogs", "cost of goods sold", "unit cost",
        "purchase cost", "expense",
        "cost / expenses", "cost/expenses", "buying cost", "purchase price",
        "purchase amount", "total purchase", "expenses", "total expenses",
        "cost (rs)", "cost (inr)", "cogs amount", "unit cost (₹)", "cost expenses",
    ],
    "profit": [
        "profit", "net profit", "gross profit", "profit amount", "margin",
        "net income", "net margin", "net profit (rs)", "net income (rs)",
        "net income (₹)", "gross margin", "earnings after cost",
    ],
    "customer_id": [
        "customer id", "customer_id", "cust id", "client id", "buyer id",
        "participant no", "participant id", "serial no", "s no", "sr no", "sl no",
    ],
    "customer_name": [
        "customer name", "customer_name", "customer", "client", "client name",
        "buyer",
        "participant name", "buyer name", "account name", "contact name",
        "patron", "consumer",
    ],
    "region": [
        "region", "area", "location", "territory", "zone", "state", "country",
        "city", "state name", "district", "branch", "outlet", "store location",
        "sales territory",
    ],
    "payment_method": [
        "payment method", "payment_method", "payment", "pay method",
        "payment type",
        "mode of payment", "payment mode", "pay mode", "mode",
    ],
}

# Revenue is the one field every analysis needs; a missing date only empties the
# trend chart, so it is no longer a hard requirement.
REQUIRED_COLUMNS = {"revenue"}

# Footer/total row markers — first-column values that indicate a summary row.
_FOOTER_MARKERS = {"total", "average", "sum", "grand total", "subtotal", "totals"}


def _normalise(s: Any) -> str:
    # str() because Excel can hand back numeric headers, which used to crash detection.
    return re.sub(r"[^a-z0-9]", " ", str(s).lower()).strip()


def _read_excel_smart(file_path: str, engine: str) -> pd.DataFrame:
    """
    Read an Excel file intelligently:
    1. Read with header=None to scan all rows.
    2. Find the row that looks most like a header (most non-null + most string values).
    3. Re-read using that row as the header.
    4. Drop rows that are entirely NaN.
    5. Drop footer/total rows where the first column is a summary marker.
    """
    # Read without a header to inspect raw rows.
    raw = pd.read_excel(file_path, header=None, engine=engine)

    best_row = 0
    best_score = -1
    scan_limit = min(10, len(raw))

    for i in range(scan_limit):
        row = raw.iloc[i]
        non_null = row.notna().sum()
        # Count cells that are plain strings (not numeric, not datetime).
        str_count = sum(
            1 for v in row
            if isinstance(v, str) and v.strip()
        )
        score = non_null + str_count * 2  # weight string cells more heavily
        if score > best_score:
            best_score = score
            best_row = i

    # Re-read using the detected header row.
    df = pd.read_excel(file_path, header=best_row, engine=engine)

    # Drop rows that are entirely NaN.
    df.dropna(how="all", inplace=True)

    # Drop footer/total rows.
    if len(df.columns) > 0:
        first_col = df.columns[0]
        footer_mask = df[first_col].apply(
            lambda v: _normalise(v) in _FOOTER_MARKERS if pd.notna(v) else False
        )
        df = df[~footer_mask]

    df.reset_index(drop=True, inplace=True)
    return df


def detect_column_mapping(df_columns: List[str]) -> Dict[str, str]:
    """Return {canonical_name: actual_df_column} for detected matches.

    Exact normalised matches win first. If none is found, a header that contains
    an alias as a whole phrase still matches, so "Order Date (mm/dd/yyyy)" and
    "Net Sales" are recognised without the user renaming anything.
    """
    mapping: Dict[str, str] = {}
    normalised = {_normalise(c): c for c in df_columns}
    claimed: set = set()

    # Pass 1: exact match.
    for canonical, aliases in COLUMN_ALIASES.items():
        for alias in aliases:
            key = _normalise(alias)
            if key in normalised and key not in claimed:
                mapping[canonical] = normalised[key]
                claimed.add(key)
                break

    # Pass 2: whole-phrase containment, longest alias first so the most specific wins.
    for canonical, aliases in COLUMN_ALIASES.items():
        if canonical in mapping:
            continue
        found = None
        for alias in sorted(aliases, key=len, reverse=True):
            phrase = _normalise(alias)
            if not phrase:
                continue
            pattern = re.compile(r"(^|\s)" + re.escape(phrase) + r"($|\s)")
            for key, original in normalised.items():
                if key in claimed:
                    continue
                if pattern.search(key):
                    found = (key, original)
                    break
            if found:
                break
        if found:
            mapping[canonical] = found[1]
            claimed.add(found[0])

    return mapping


def _safe_float(val: Any) -> Optional[float]:
    try:
        if pd.isna(val):
            return None
        return float(str(val).replace(",", "").replace("$", "").replace("₹", "").strip())
    except (ValueError, TypeError):
        return None


def _safe_date(val: Any) -> Optional[date]:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return None
    try:
        parsed = pd.to_datetime(val, errors="coerce")
        if pd.isna(parsed):
            return None
        return parsed.date()
    except Exception:
        return None


def _safe_str(val: Any) -> Optional[str]:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return None
    s = str(val).strip()
    return s if s and s.lower() not in ("nan", "none", "null", "") else None


def parse_file(file_path: str) -> pd.DataFrame:
    ext = os.path.splitext(file_path)[1].lower()
    if ext == ".csv":
        # Try multiple encodings
        for enc in ("utf-8", "latin-1", "cp1252"):
            try:
                return pd.read_csv(file_path, encoding=enc)
            except UnicodeDecodeError:
                continue
        return pd.read_csv(file_path, encoding="utf-8", errors="replace")
    elif ext == ".xlsx":
        return _read_excel_smart(file_path, engine="openpyxl")
    elif ext == ".xls":
        return _read_excel_smart(file_path, engine="xlrd")
    else:
        raise ValueError(f"Unsupported file type: {ext}")


def validate_and_process(
    df: pd.DataFrame,
    column_mapping: Optional[Dict[str, str]] = None,
) -> Tuple[pd.DataFrame, List[str], List[Dict]]:
    """
    Map columns, validate required fields, return:
    - clean DataFrame with canonical column names
    - list of missing required fields
    - list of invalid row reports
    """
    if column_mapping:
        source_map = dict(column_mapping)
    else:
        source_map = detect_column_mapping(list(df.columns))
    df = df.rename(columns={v: k for k, v in source_map.items()})

    invalid_rows = []
    valid_mask = pd.Series([True] * len(df), index=df.index)

    if "order_date" in df.columns:
        df["order_date_parsed"] = df["order_date"].apply(_safe_date)
        bad = df["order_date_parsed"].isna() & df["order_date"].notna()
        for idx in df[bad].index:
            invalid_rows.append({"row": int(idx) + 2, "reason": "Invalid date format", "value": str(df.at[idx, "order_date"])})
        valid_mask &= df["order_date_parsed"].notna() | df["order_date"].isna()
        df["order_date"] = df["order_date_parsed"]
        df.drop(columns=["order_date_parsed"], inplace=True)

    if "revenue" in df.columns:
        df["revenue_parsed"] = df["revenue"].apply(_safe_float)
        bad = df["revenue_parsed"].isna() & df["revenue"].notna()
        for idx in df[bad].index:
            invalid_rows.append({"row": int(idx) + 2, "reason": "Invalid revenue value", "value": str(df.at[idx, "revenue"])})
        df["revenue"] = df["revenue_parsed"]
        df.drop(columns=["revenue_parsed"], inplace=True)

    # Parse numeric fields
    for col in ["quantity", "unit_price", "cost", "profit"]:
        if col in df.columns:
            df[col] = df[col].apply(_safe_float)

    # A per-unit cost column has to be multiplied by quantity to get the line cost;
    # otherwise profit mixes a per-unit figure with a line-total revenue.
    if "cost" in df.columns and "quantity" in df.columns:
        cost_header = _normalise(source_map.get("cost", ""))
        if "unit" in cost_header or "per unit" in cost_header:
            df["cost"] = df["cost"] * df["quantity"]
            logger.info("Cost column %r treated as per-unit; multiplied by quantity", source_map.get("cost"))

    # Derive revenue if missing but quantity and unit_price available
    if "revenue" not in df.columns or df["revenue"].isna().all():
        if "quantity" in df.columns and "unit_price" in df.columns:
            df["revenue"] = df["quantity"] * df["unit_price"]

    # Derive profit if cost and revenue available but profit missing
    if "profit" not in df.columns or df["profit"].isna().all():
        if "cost" in df.columns and "revenue" in df.columns:
            df["profit"] = df["revenue"] - df["cost"]

    # Checked after derivation: Quantity x Unit Price is a valid revenue even
    # when the sheet has no revenue column.
    missing_required = [col for col in REQUIRED_COLUMNS if col not in df.columns]

    clean_df = df[valid_mask].copy()
    return clean_df, missing_required, invalid_rows


def _parse_bytes(content: bytes, ext: str) -> pd.DataFrame:
    """Parse a DataFrame directly from file bytes (works for S3 and local)."""
    if ext == ".csv":
        for enc in ("utf-8", "latin-1", "cp1252"):
            try:
                import io as _io
                return pd.read_csv(_io.BytesIO(content), encoding=enc)
            except UnicodeDecodeError:
                continue
        import io as _io
        return pd.read_csv(_io.BytesIO(content), encoding="utf-8", errors="replace")
    elif ext == ".xlsx":
        import io as _io
        return _read_excel_bytes(content, engine="openpyxl")
    elif ext == ".xls":
        import io as _io
        return _read_excel_bytes(content, engine="xlrd")
    else:
        raise ValueError(f"Unsupported file type: {ext}")


def _read_excel_bytes(content: bytes, engine: str) -> pd.DataFrame:
    """Smart Excel reader that operates on raw bytes (S3-compatible)."""
    import io as _io
    # Read raw with no header to find the real header row
    raw = pd.read_excel(_io.BytesIO(content), engine=engine, header=None)
    if len(raw) == 0:
        return raw

    best_row, best_score = 0, -1
    scan_limit = min(len(raw), 10)
    for i in range(scan_limit):
        row = raw.iloc[i]
        non_null = row.notna().sum()
        strings = sum(1 for v in row if isinstance(v, str))
        score = non_null + strings * 2
        if score > best_score:
            best_score, best_row = score, i

    df = pd.read_excel(_io.BytesIO(content), engine=engine, header=best_row)
    df = df.dropna(how="all")
    # Drop footer/total rows
    if len(df) > 0:
        first_col = df.columns[0]
        mask = df[first_col].astype(str).str.strip().str.lower().isin(
            ["total", "average", "sum", "grand total", "totals", "avg"]
        )
        df = df[~mask]
    return df


def save_file(file_content: bytes, original_filename: str) -> str:
    """Save uploaded file via storage service (local disk or S3). Returns storage key."""
    from app.services import storage_service
    ext = os.path.splitext(original_filename)[1].lower()
    unique_name = f"{uuid.uuid4().hex}{ext}"
    return storage_service.save_file(file_content, unique_name)


def process_upload(
    db: Session,
    user_id: int,
    file_content: bytes,
    original_filename: str,
    column_mapping: Optional[Dict[str, str]] = None,
) -> Dataset:
    """Full upload pipeline: save → parse → validate → persist sales → return Dataset."""
    ext = os.path.splitext(original_filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError(f"File type '{ext}' is not supported. Allowed: {', '.join(ALLOWED_EXTENSIONS)}")

    if len(file_content) > MAX_FILE_SIZE:
        raise ValueError(f"File size exceeds {settings.MAX_UPLOAD_SIZE_MB}MB limit")

    file_path = save_file(file_content, original_filename)
    stored_name = os.path.basename(file_path) if os.path.sep in str(file_path) else file_path

    dataset = Dataset(
        user_id=user_id,
        filename=stored_name,
        original_filename=original_filename,
        file_type=ext.lstrip("."),
        file_size=len(file_content),
        status=DatasetStatus.processing,
    )
    db.add(dataset)
    db.flush()

    try:
        # Parse from raw bytes: works identically for local and S3 storage
        df_raw = _parse_bytes(file_content, ext)
        df_clean, missing_required, invalid_rows = validate_and_process(df_raw, column_mapping)

        # If Python could not find revenue, ask Gemini to help map columns
        if missing_required and not column_mapping and settings.GEMINI_API_KEY:
            logger.info("Python detection missing %s — asking Gemini", missing_required)
            try:
                from app.services.gemini_service import gemini_detect_columns
                sample = df_raw.head(5).replace({float('nan'): None}).to_dict(orient="records")
                gemini_mapping = gemini_detect_columns(list(df_raw.columns), sample)
                if gemini_mapping:
                    # Re-run with Gemini's mapping
                    df_clean2, missing2, invalid2 = validate_and_process(df_raw, gemini_mapping)
                    if not missing2:
                        df_clean = df_clean2
                        missing_required = missing2
                        invalid_rows = invalid2
                        logger.info("Gemini mapping resolved missing columns")
            except Exception as gem_exc:
                logger.warning("Gemini column assist failed: %s", gem_exc)

        if missing_required:
            seen = ", ".join(str(c) for c in df_raw.columns)[:400]
            hints = {
                "revenue": "Revenue, Total Sales, Sales, Amount, Net Sales",
                "order_date": "Order Date, Date, Invoice Date",
            }
            wanted = "; ".join(f"{col} ({hints[col]})" for col in missing_required if col in hints)
            raise ValueError(
                f"Could not find a column for: {', '.join(missing_required)}. "
                f"Columns in your file: {seen}. "
                f"Rename one to match: {wanted}, or send column_mapping."
            )

        sales_to_insert = []
        for _, row in df_clean.iterrows():
            sale = Sale(
                dataset_id=dataset.id,
                user_id=user_id,
                order_id=_safe_str(row.get("order_id")),
                order_date=row.get("order_date"),
                product_name=_safe_str(row.get("product_name")),
                category=_safe_str(row.get("category")),
                quantity=row.get("quantity"),
                unit_price=row.get("unit_price"),
                revenue=row.get("revenue"),
                cost=row.get("cost"),
                profit=row.get("profit"),
                customer_id=_safe_str(row.get("customer_id")),
                customer_name=_safe_str(row.get("customer_name")),
                region=_safe_str(row.get("region")),
                payment_method=_safe_str(row.get("payment_method")),
            )
            sales_to_insert.append(sale)

        db.bulk_save_objects(sales_to_insert)

        dataset.total_rows = len(df_raw)
        dataset.valid_rows = len(df_clean)
        dataset.invalid_rows = len(df_raw) - len(df_clean)
        dataset.status = DatasetStatus.completed
        db.commit()
        db.refresh(dataset)
        return dataset

    except Exception as exc:
        dataset.status = DatasetStatus.failed
        dataset.error_message = str(exc)
        db.commit()
        # The file was stored before validation; don't leave orphans behind.
        from app.services import storage_service
        try:
            storage_service.delete_file(stored_name)
        except Exception:
            logger.warning("Could not remove failed upload file: %s", stored_name)
        raise


def get_preview(db: Session, user_id: int, dataset_id: int) -> Dict:
    """Return first 10 rows of the dataset with column info."""
    from app.services import storage_service

    dataset = db.query(Dataset).filter(
        Dataset.id == dataset_id, Dataset.user_id == user_id
    ).first()
    if not dataset:
        raise ValueError("Dataset not found")

    content = storage_service.read_file(dataset.filename)
    if content is None:
        raise ValueError("File no longer available in storage")

    ext = f".{dataset.file_type}"
    df = _parse_bytes(content, ext)
    auto_mapping = detect_column_mapping(list(df.columns))

    # If revenue still not found, try Gemini
    if "revenue" not in auto_mapping and settings.GEMINI_API_KEY:
        try:
            from app.services.gemini_service import gemini_detect_columns
            sample = df.head(5).replace({float('nan'): None}).to_dict(orient="records")
            gemini_map = gemini_detect_columns(list(df.columns), sample)
            if gemini_map:
                auto_mapping.update(gemini_map)
        except Exception:
            pass

    rows = df.head(10).replace({np.nan: None}).to_dict(orient="records")

    return {
        "dataset_id": dataset_id,
        "columns": list(df.columns),
        "rows": rows,
        "total_rows": dataset.total_rows,
        "valid_rows": dataset.valid_rows,
        "invalid_rows": dataset.invalid_rows,
        "missing_columns": [col for col in REQUIRED_COLUMNS if col not in auto_mapping],
        "detected_columns": auto_mapping,
    }

