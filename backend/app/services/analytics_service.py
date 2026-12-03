"""
analytics_service.py
Calculates all business metrics from the sales table using Pandas + SQL.
No numbers are invented – every figure comes from actual data.
"""
from __future__ import annotations

import pandas as pd
import numpy as np
from typing import Optional, List, Dict, Any
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.models.sale import Sale
from app.schemas.analytics import (
    KPISummary,
    RevenueTrendPoint,
    CategoryBreakdown,
    ProductPerformance,
    CustomerPerformance,
    RegionPerformance,
)


def _safe_div(numerator: float, denominator: float) -> Optional[float]:
    if denominator == 0 or denominator is None:
        return None
    return numerator / denominator


def _has_order_ids(df: pd.DataFrame) -> bool:
    """True when the uploaded sheet actually carried usable order identifiers."""
    return "order_id" in df.columns and df["order_id"].notna().any()


def _orders_agg(df: pd.DataFrame):
    """Aggregation spec for order counts: unique ids when present, else row count."""
    return ("order_id", "nunique") if _has_order_ids(df) else ("id", "count")


def _count_orders(df: pd.DataFrame) -> int:
    """A file with no order-id column still has orders: every row is one."""
    return int(df["order_id"].nunique()) if _has_order_ids(df) else int(len(df))


def _load_df(db: Session, user_id: int, filters: Dict[str, Any]) -> pd.DataFrame:
    """Load sale records into a Pandas DataFrame, applying optional filters."""
    query = db.query(Sale).filter(Sale.user_id == user_id)

    if filters.get("dataset_id"):
        query = query.filter(Sale.dataset_id == int(filters["dataset_id"]))
    if filters.get("start_date"):
        query = query.filter(Sale.order_date >= filters["start_date"])
    if filters.get("end_date"):
        query = query.filter(Sale.order_date <= filters["end_date"])
    if filters.get("category"):
        query = query.filter(Sale.category == filters["category"])
    if filters.get("region"):
        query = query.filter(Sale.region == filters["region"])
    if filters.get("product"):
        query = query.filter(Sale.product_name == filters["product"])

    rows = query.all()
    if not rows:
        return pd.DataFrame()

    data = [
        {
            "id": r.id,
            "order_date": r.order_date,
            "product_name": r.product_name,
            "category": r.category,
            "quantity": r.quantity,
            "unit_price": r.unit_price,
            "revenue": r.revenue,
            "cost": r.cost,
            "profit": r.profit,
            "customer_id": r.customer_id,
            "customer_name": r.customer_name,
            "region": r.region,
            "payment_method": r.payment_method,
            "order_id": r.order_id,
        }
        for r in rows
    ]
    df = pd.DataFrame(data)
    if "order_date" in df.columns:
        df["order_date"] = pd.to_datetime(df["order_date"], errors="coerce")
    return df


def get_kpi_summary(db: Session, user_id: int, filters: Dict[str, Any]) -> KPISummary:
    df = _load_df(db, user_id, filters)

    if df.empty:
        return KPISummary(
            total_revenue=None,
            total_profit=None,
            total_orders=0,
            total_units_sold=None,
            avg_order_value=None,
            profit_margin=None,
            revenue_growth=None,
            best_selling_product=None,
            top_region=None,
        )

    total_revenue = float(df["revenue"].dropna().sum()) if "revenue" in df else None
    total_profit = float(df["profit"].dropna().sum()) if "profit" in df else None
    total_orders = _count_orders(df)
    total_units_sold = float(df["quantity"].dropna().sum()) if "quantity" in df else None
    avg_order_value = _safe_div(total_revenue or 0, total_orders)
    profit_margin = (
        round(_safe_div((total_profit or 0), (total_revenue or 0)) * 100, 2)
        if total_revenue
        else None
    )

    # Revenue growth: compare last half vs first half of date range
    revenue_growth = None
    if "order_date" in df.columns and total_revenue:
        dated = df.dropna(subset=["order_date", "revenue"])
        if len(dated) >= 2:
            mid = dated["order_date"].median()
            prev = dated[dated["order_date"] <= mid]["revenue"].sum()
            curr = dated[dated["order_date"] > mid]["revenue"].sum()
            revenue_growth = round(_safe_div(curr - prev, prev) * 100, 2) if prev else None

    best_selling_product = None
    if "product_name" in df.columns and "revenue" in df.columns:
        ps = df.groupby("product_name")["revenue"].sum()
        if not ps.empty:
            best_selling_product = str(ps.idxmax())

    top_region = None
    if "region" in df.columns and "revenue" in df.columns:
        rs = df.groupby("region")["revenue"].sum()
        if not rs.empty:
            top_region = str(rs.idxmax())

    return KPISummary(
        total_revenue=round(total_revenue, 2) if total_revenue is not None else None,
        total_profit=round(total_profit, 2) if total_profit is not None else None,
        total_orders=total_orders,
        total_units_sold=round(total_units_sold, 2) if total_units_sold is not None else None,
        avg_order_value=round(avg_order_value, 2) if avg_order_value is not None else None,
        profit_margin=profit_margin,
        revenue_growth=revenue_growth,
        best_selling_product=best_selling_product,
        top_region=top_region,
    )


def get_revenue_trend(
    db: Session, user_id: int, filters: Dict[str, Any], granularity: str = "monthly"
) -> List[RevenueTrendPoint]:
    df = _load_df(db, user_id, filters)
    if df.empty or "order_date" not in df.columns:
        return []

    df = df.dropna(subset=["order_date"])
    if granularity == "daily":
        df["period"] = df["order_date"].dt.strftime("%Y-%m-%d")
    elif granularity == "weekly":
        df["period"] = df["order_date"].dt.to_period("W").dt.start_time.dt.strftime("%Y-%m-%d")
    else:
        df["period"] = df["order_date"].dt.strftime("%Y-%m")

    agg: Dict[str, Any] = {"revenue": ("revenue", "sum")}
    # Only report profit when the data actually carries it — previously a missing
    # profit column was silently aliased to a row *count*, which is not a profit figure.
    has_profit = "profit" in df.columns and df["profit"].notna().any()
    if has_profit:
        agg["profit"] = ("profit", "sum")
    agg["orders"] = _orders_agg(df)

    grouped = df.groupby("period").agg(**agg).reset_index().sort_values("period")

    return [
        RevenueTrendPoint(
            period=row["period"],
            revenue=round(float(row["revenue"]), 2) if not pd.isna(row["revenue"]) else 0.0,
            profit=(
                round(float(row["profit"]), 2)
                if has_profit and not pd.isna(row["profit"])
                else None
            ),
            orders=int(row["orders"]) if not pd.isna(row["orders"]) else 0,
        )
        for _, row in grouped.iterrows()
    ]


def get_category_breakdown(
    db: Session, user_id: int, filters: Dict[str, Any]
) -> List[CategoryBreakdown]:
    df = _load_df(db, user_id, filters)
    if df.empty or "category" not in df.columns:
        return []

    df = df.dropna(subset=["category"])
    grouped = (
        df.groupby("category")
        .agg(
            revenue=("revenue", "sum"),
            orders=_orders_agg(df),
            units_sold=("quantity", "sum"),
        )
        .reset_index()
        .sort_values("revenue", ascending=False)
    )

    return [
        CategoryBreakdown(
            category=row["category"],
            revenue=round(float(row["revenue"]), 2),
            orders=int(row["orders"]),
            units_sold=round(float(row["units_sold"]), 2) if not pd.isna(row["units_sold"]) else 0.0,
        )
        for _, row in grouped.iterrows()
    ]


def get_product_performance(
    db: Session, user_id: int, filters: Dict[str, Any], limit: int = 20
) -> List[ProductPerformance]:
    df = _load_df(db, user_id, filters)
    if df.empty or "product_name" not in df.columns:
        return []

    df = df.dropna(subset=["product_name"])
    agg_dict: Dict[str, Any] = {"revenue": ("revenue", "sum")}
    if "quantity" in df.columns:
        agg_dict["units_sold"] = ("quantity", "sum")
    if "profit" in df.columns:
        agg_dict["profit"] = ("profit", "sum")
    agg_dict["orders"] = _orders_agg(df)
    if "category" in df.columns:
        agg_dict["category"] = ("category", "first")

    grouped = (
        df.groupby("product_name")
        .agg(**agg_dict)
        .reset_index()
        .sort_values("revenue", ascending=False)
        .head(limit)
    )

    result = []
    for _, row in grouped.iterrows():
        result.append(
            ProductPerformance(
                product_name=row["product_name"],
                category=row.get("category") if "category" in row.index else None,
                revenue=round(float(row["revenue"]), 2),
                units_sold=round(float(row.get("units_sold", 0)), 2),
                profit=round(float(row["profit"]), 2) if "profit" in row.index and not pd.isna(row.get("profit")) else None,
                orders=int(row.get("orders", 0)),
            )
        )
    return result


def get_customer_performance(
    db: Session, user_id: int, filters: Dict[str, Any], limit: int = 20
) -> List[CustomerPerformance]:
    df = _load_df(db, user_id, filters)
    if df.empty:
        return []

    group_col = None
    name_col = None
    if "customer_name" in df.columns and df["customer_name"].notna().any():
        group_col = "customer_name"
        name_col = "customer_name"
    elif "customer_id" in df.columns and df["customer_id"].notna().any():
        group_col = "customer_id"

    if not group_col:
        return []

    agg_dict: Dict[str, Any] = {
        "total_revenue": ("revenue", "sum"),
        "total_orders": _orders_agg(df),
    }

    grouped = (
        df.dropna(subset=[group_col])
        .groupby(group_col)
        .agg(**agg_dict)
        .reset_index()
        .sort_values("total_revenue", ascending=False)
        .head(limit)
    )

    result = []
    for _, row in grouped.iterrows():
        rev = float(row["total_revenue"])
        orders = int(row["total_orders"])
        result.append(
            CustomerPerformance(
                customer_name=row[group_col] if name_col else None,
                customer_id=row[group_col] if group_col == "customer_id" else None,
                total_revenue=round(rev, 2),
                total_orders=orders,
                avg_order_value=round(_safe_div(rev, orders) or 0.0, 2),
            )
        )
    return result


def get_region_performance(
    db: Session, user_id: int, filters: Dict[str, Any]
) -> List[RegionPerformance]:
    df = _load_df(db, user_id, filters)
    if df.empty or "region" not in df.columns:
        return []

    df = df.dropna(subset=["region"])
    agg_dict: Dict[str, Any] = {
        "revenue": ("revenue", "sum"),
        "orders": _orders_agg(df),
    }
    if "profit" in df.columns:
        agg_dict["profit"] = ("profit", "sum")

    grouped = (
        df.groupby("region")
        .agg(**agg_dict)
        .reset_index()
        .sort_values("revenue", ascending=False)
    )

    return [
        RegionPerformance(
            region=row["region"],
            revenue=round(float(row["revenue"]), 2),
            orders=int(row["orders"]),
            profit=round(float(row["profit"]), 2) if "profit" in row.index and not pd.isna(row.get("profit")) else None,
        )
        for _, row in grouped.iterrows()
    ]


def build_analytics_summary_for_ai(
    db: Session,
    user_id: int,
    dataset_id: Optional[int] = None,
    filters: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Build a compact, anonymized analytics summary to pass to Gemini."""
    filters = dict(filters or {})
    if dataset_id:
        filters["dataset_id"] = dataset_id
    kpi = get_kpi_summary(db, user_id, filters)
    trend = get_revenue_trend(db, user_id, filters)
    cats = get_category_breakdown(db, user_id, filters)
    products = get_product_performance(db, user_id, filters, limit=10)
    regions = get_region_performance(db, user_id, filters)

    return {
        "kpi": kpi.model_dump(),
        "revenue_trend": [t.model_dump() for t in trend[-12:]],  # last 12 periods
        "top_categories": [c.model_dump() for c in cats[:8]],
        "top_products": [p.model_dump() for p in products[:10]],
        "regions": [r.model_dump() for r in regions[:8]],
    }
