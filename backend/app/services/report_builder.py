"""
report_builder.py
Computes the figures behind a periodic business report: the selected window, the
preceding window of the same length, and the change between them. Gemini turns
these numbers into prose; it never supplies them.
"""
from __future__ import annotations

from typing import Any, Dict, Optional

import pandas as pd
from sqlalchemy.orm import Session

from app.services.analytics_service import _load_df, _count_orders

PERIOD_DAYS = {"weekly": 7, "monthly": 30}


def _r(value: Optional[float]) -> Optional[float]:
    if value is None or (isinstance(value, float) and pd.isna(value)):
        return None
    return round(float(value), 2)


def _pct(new: Optional[float], old: Optional[float]) -> Optional[float]:
    if new is None or old is None or old == 0:
        return None
    return round((new - old) / old * 100, 2)


def _top(series: pd.Series, limit: int = 5) -> Dict[str, float]:
    if series is None or series.empty:
        return {}
    return {str(k): _r(v) for k, v in series.nlargest(limit).items()}


def _metrics(window: pd.DataFrame) -> Dict[str, Any]:
    revenue = float(window["revenue"].fillna(0).sum()) if "revenue" in window.columns else 0.0
    orders = _count_orders(window)

    if "profit" in window.columns and window["profit"].notna().any():
        profit = float(window["profit"].fillna(0).sum())
    elif "cost" in window.columns and window["cost"].notna().any():
        profit = revenue - float(window["cost"].fillna(0).sum())
    else:
        profit = None

    units = float(window["quantity"].fillna(0).sum()) if "quantity" in window.columns else None

    return {
        "revenue": _r(revenue),
        "profit": _r(profit),
        "profit_margin_pct": _r(profit / revenue * 100) if profit is not None and revenue else None,
        "orders": orders,
        "units_sold": _r(units),
        "avg_order_value": _r(revenue / orders) if orders else None,
        "top_products": _top(window.groupby("product_name")["revenue"].sum()) if "product_name" in window.columns else {},
        "top_categories": _top(window.groupby("category")["revenue"].sum()) if "category" in window.columns else {},
        "top_regions": _top(window.groupby("region")["revenue"].sum()) if "region" in window.columns else {},
    }


def build_period_metrics(
    db: Session,
    user_id: int,
    period: str = "weekly",
    dataset_id: Optional[int] = None,
) -> Dict[str, Any]:
    """Build current-vs-previous metrics for 'weekly' or 'monthly'."""
    days = PERIOD_DAYS.get(period)
    if not days:
        return {"error": "invalid_period", "message": "period must be 'weekly' or 'monthly'."}

    filters = {"dataset_id": dataset_id} if dataset_id else {}
    df = _load_df(db, user_id, filters)
    if df.empty or "order_date" not in df.columns:
        return {"error": "no_data", "message": "Upload dated sales data before generating a report."}

    df = df.dropna(subset=["order_date"])
    if df.empty:
        return {"error": "no_data", "message": "No rows have a usable order date."}

    end = df["order_date"].max()
    span = pd.Timedelta(days=days)
    start = end - span + pd.Timedelta(days=1)
    prev_end = start - pd.Timedelta(days=1)
    prev_start = prev_end - span + pd.Timedelta(days=1)

    current = _metrics(df[(df["order_date"] >= start) & (df["order_date"] <= end)])
    previous = _metrics(df[(df["order_date"] >= prev_start) & (df["order_date"] <= prev_end)])

    if not current["orders"]:
        return {
            "error": "no_data",
            "message": f"No orders fall in the most recent {period} window ({start.date()} to {end.date()}).",
        }

    return {
        "period": period,
        "period_start": start.date().isoformat(),
        "period_end": end.date().isoformat(),
        "previous_period_start": prev_start.date().isoformat(),
        "previous_period_end": prev_end.date().isoformat(),
        "current": current,
        "previous": previous,
        "change": {
            "revenue_pct": _pct(current["revenue"], previous["revenue"]),
            "profit_pct": _pct(current["profit"], previous["profit"]),
            "orders_pct": _pct(current["orders"], previous["orders"]),
            "avg_order_value_pct": _pct(current["avg_order_value"], previous["avg_order_value"]),
        },
        "title": f"{period.title()} report · {start.date()} to {end.date()}",
    }