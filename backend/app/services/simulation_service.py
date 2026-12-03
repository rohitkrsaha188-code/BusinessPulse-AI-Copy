"""
simulation_service.py
Deterministic what-if arithmetic over the user's real sales rows.

Every projected figure is computed here from actual data. No demand response is
invented: the caller states price, volume and cost changes, and the projections
follow from those assumptions.
"""
from __future__ import annotations

from typing import Any, Dict, Optional

import pandas as pd
from sqlalchemy.orm import Session

from app.services.analytics_service import _load_df


def _r(value: Optional[float]) -> Optional[float]:
    if value is None or (isinstance(value, float) and pd.isna(value)):
        return None
    return round(float(value), 2)


def _pct(new: Optional[float], old: Optional[float]) -> Optional[float]:
    if new is None or old is None or old == 0:
        return None
    return round((new - old) / old * 100, 2)


def simulate(
    db: Session,
    user_id: int,
    price_change_pct: float = 0.0,
    quantity_change_pct: float = 0.0,
    cost_change_pct: float = 0.0,
    dataset_id: Optional[int] = None,
) -> Dict[str, Any]:
    """Project revenue, cost and profit under a stated set of changes."""
    filters = {"dataset_id": dataset_id} if dataset_id else {}
    df = _load_df(db, user_id, filters)

    if df.empty:
        return {
            "error": "no_data",
            "message": "Upload sales data before running a simulation.",
        }

    price_factor = 1 + price_change_pct / 100
    qty_factor = 1 + quantity_change_pct / 100
    cost_factor = 1 + cost_change_pct / 100

    if min(price_factor, qty_factor, cost_factor) < 0:
        return {
            "error": "invalid_input",
            "message": "Price, quantity and cost changes cannot exceed -100%.",
        }

    baseline_revenue = float(df["revenue"].fillna(0).sum())
    has_cost = "cost" in df.columns and df["cost"].notna().any()
    baseline_cost = float(df["cost"].fillna(0).sum()) if has_cost else None

    if "profit" in df.columns and df["profit"].notna().any():
        baseline_profit = float(df["profit"].fillna(0).sum())
    elif has_cost:
        baseline_profit = baseline_revenue - baseline_cost
    else:
        baseline_profit = None

    scenario_revenue = baseline_revenue * price_factor * qty_factor
    if has_cost:
        # Cost follows units, plus any stated per-unit cost change.
        scenario_cost = baseline_cost * qty_factor * cost_factor
        scenario_profit = scenario_revenue - scenario_cost
    else:
        scenario_cost = None
        scenario_profit = None

    # Volume needed to keep revenue flat after a price change.
    break_even_volume_pct = ((1 / price_factor) - 1) * 100 if price_factor > 0 else None

    categories = []
    if "category" in df.columns and df["category"].notna().any():
        for name, group in df.dropna(subset=["category"]).groupby("category"):
            base = float(group["revenue"].fillna(0).sum())
            scenario = base * price_factor * qty_factor
            categories.append({
                "category": str(name),
                "baseline_revenue": _r(base),
                "scenario_revenue": _r(scenario),
                "delta": _r(scenario - base),
            })
        categories.sort(key=lambda c: c["baseline_revenue"] or 0, reverse=True)
        categories = categories[:6]

    return {
        "inputs": {
            "price_change_pct": round(price_change_pct, 2),
            "quantity_change_pct": round(quantity_change_pct, 2),
            "cost_change_pct": round(cost_change_pct, 2),
        },
        "baseline": {
            "revenue": _r(baseline_revenue),
            "cost": _r(baseline_cost),
            "profit": _r(baseline_profit),
            "profit_margin_pct": _r(baseline_profit / baseline_revenue * 100) if baseline_profit is not None and baseline_revenue else None,
        },
        "scenario": {
            "revenue": _r(scenario_revenue),
            "cost": _r(scenario_cost),
            "profit": _r(scenario_profit),
            "profit_margin_pct": _r(scenario_profit / scenario_revenue * 100) if scenario_profit is not None and scenario_revenue else None,
        },
        "delta": {
            "revenue": _r(scenario_revenue - baseline_revenue),
            "revenue_pct": _pct(scenario_revenue, baseline_revenue),
            "cost": _r(scenario_cost - baseline_cost) if scenario_cost is not None and baseline_cost is not None else None,
            "profit": _r(scenario_profit - baseline_profit) if scenario_profit is not None and baseline_profit is not None else None,
            "profit_pct": _pct(scenario_profit, baseline_profit) if scenario_profit is not None else None,
        },
        "break_even_volume_pct": _r(break_even_volume_pct),
        "categories": categories,
        "orders_baseline": int(df["order_id"].nunique()) if "order_id" in df.columns else int(len(df)),
        "assumptions": (
            "Revenue scales with the stated price and volume changes. Unit costs stay flat "
            "unless a cost change is entered. No customer demand response is inferred from "
            "history; the volume change is an input, not a prediction."
        ),
    }