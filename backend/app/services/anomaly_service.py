"""
anomaly_service.py
Finds unusual revenue movements with statistics computed in Python. Gemini is
only asked to explain what this module has already measured.
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd
from sqlalchemy.orm import Session

from app.services.analytics_service import _load_df, _orders_agg

# Each period is compared with the median of the periods before it, so a sudden
# change is caught even when the whole series is volatile.
LOOKBACK = 8
Z_THRESHOLD = 2.5
MIN_DEVIATION_PCT = 40.0
MIN_POINTS = LOOKBACK + 2


def _bucket_series(df: pd.DataFrame, granularity: str) -> pd.DataFrame:
    period = "D" if granularity == "daily" else "W"
    grouped = (
        df.assign(bucket=df["order_date"].dt.to_period(period).dt.start_time)
        .groupby("bucket")
        .agg(revenue=("revenue", "sum"), orders=_orders_agg(df))
        .reset_index()
        .sort_values("bucket")
    )
    return grouped


def _context(df: pd.DataFrame) -> Dict[str, Any]:
    ctx: Dict[str, Any] = {
        "total_revenue": round(float(df["revenue"].fillna(0).sum()), 2),
        "orders": int(df["order_id"].nunique()) if "order_id" in df.columns else int(len(df)),
    }
    if "category" in df.columns and df["category"].notna().any():
        cats = df.groupby("category")["revenue"].sum().sort_values(ascending=False)
        ctx["category_revenue"] = {str(k): round(float(v), 2) for k, v in cats.head(6).items()}
    if "region" in df.columns and df["region"].notna().any():
        regions = df.groupby("region")["revenue"].sum().sort_values(ascending=False)
        ctx["region_revenue"] = {str(k): round(float(v), 2) for k, v in regions.head(6).items()}
    return ctx


def detect_revenue_anomalies(
    db: Session, user_id: int, dataset_id: Optional[int] = None
) -> Dict[str, Any]:
    """Return measured revenue anomalies for one user's data."""
    filters = {"dataset_id": dataset_id} if dataset_id else {}
    df = _load_df(db, user_id, filters)

    empty = {
        "granularity": None,
        "points": 0,
        "baseline_revenue": None,
        "anomalies": [],
        "context": {},
        "note": "No sales data to analyse yet.",
    }
    if df.empty or "order_date" not in df.columns or "revenue" not in df.columns:
        return empty

    df = df.dropna(subset=["order_date"]).copy()
    if df.empty:
        return empty

    # Daily buckets only when the data is dense enough for a daily figure to mean
    # something; on sparse data a single order moves a day by hundreds of percent.
    distinct_days = df["order_date"].dt.normalize().nunique()
    orders_per_day = len(df) / max(distinct_days, 1)
    granularity = "daily" if (distinct_days >= 21 and orders_per_day >= 3) else "weekly"
    series = _bucket_series(df, granularity).dropna(subset=["revenue"])

    if len(series) < MIN_POINTS:
        empty["note"] = (
            f"Need at least {MIN_POINTS} {granularity} points to detect anomalies; "
            f"this data has {len(series)}."
        )
        return empty

    values = series["revenue"].to_numpy(dtype=float)
    baseline = float(np.median(values))

    anomalies: List[Dict[str, Any]] = []
    for i in range(LOOKBACK, len(series)):
        window = values[i - LOOKBACK:i]
        expected = float(np.median(window))
        if expected <= 0:
            continue

        value = float(values[i])
        deviation_pct = (value - expected) / expected * 100
        if abs(deviation_pct) < MIN_DEVIATION_PCT:
            continue

        # Robust z against the local baseline; the materiality floor alone decides
        # when the preceding periods were all identical (MAD = 0).
        mad = float(np.median(np.abs(window - expected)))
        if mad > 0:
            score = 0.6745 * (value - expected) / mad
            if abs(score) < Z_THRESHOLD:
                continue
        else:
            score = 0.0

        row = series.iloc[i]
        anomalies.append({
            "period": row["bucket"].strftime("%Y-%m-%d"),
            "revenue": round(value, 2),
            "expected": round(expected, 2),
            "deviation_pct": round(float(deviation_pct), 2),
            "direction": "spike" if value > expected else "drop",
            "score": round(float(score), 2),
            "orders": int(row["orders"]),
        })

    anomalies.sort(key=lambda a: abs(a["deviation_pct"]), reverse=True)

    return {
        "granularity": granularity,
        "points": int(len(series)),
        "method": (
            f"each period compared with the median of the previous {LOOKBACK} periods; "
            f"flagged at >= {MIN_DEVIATION_PCT:.0f}% deviation and robust z >= {Z_THRESHOLD}"
        ),
        "baseline_revenue": round(baseline, 2),
        "period_start": series["bucket"].min().strftime("%Y-%m-%d"),
        "period_end": series["bucket"].max().strftime("%Y-%m-%d"),
        "anomalies": anomalies[:12],
        "checked": int(len(series)),
        "context": _context(df),
    }