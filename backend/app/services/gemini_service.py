"""
gemini_service.py
All Gemini API calls happen here. The API key never leaves the backend.
"""
from __future__ import annotations

import json
import logging
import time
from typing import Optional, Dict, Any

from app.core.config import settings

logger = logging.getLogger(__name__)

UNAVAILABLE_MSG = (
    "AI insights are temporarily unavailable. "
    "Please check that GEMINI_API_KEY is set and try again."
)


def _get_client():
    """Lazily initialise the Gemini client."""
    if not settings.GEMINI_API_KEY:
        return None
    try:
        from google import genai
        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        return client
    except Exception as exc:
        logger.warning("Failed to initialise Gemini client: %s", exc)
        return None


# Errors that will never succeed on retry: bad key, bad model, bad request.
_PERMANENT = ("API_KEY_INVALID", "INVALID_ARGUMENT", "PERMISSION_DENIED",
              "404", "NOT_FOUND", "400", "403")
_MAX_ATTEMPTS = 3


def _call_gemini(prompt: str) -> Optional[str]:
    """Send a single prompt and return the text response.

    Retries transient failures (503 spikes, dropped connections, timeouts) with a
    fresh client each time, because a single blip otherwise reaches the user as
    "AI insights are temporarily unavailable".
    """
    if not settings.GEMINI_API_KEY:
        return None

    for attempt in range(1, _MAX_ATTEMPTS + 1):
        try:
            client = _get_client()  # fresh client per attempt: no stale keep-alive
            if not client:
                return None
            response = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=prompt,
            )
            return response.text
        except Exception as exc:
            message = str(exc)
            permanent = any(token in message for token in _PERMANENT)
            if not permanent and attempt < _MAX_ATTEMPTS:
                delay = 2 ** (attempt - 1)  # 1s, then 2s
                logger.warning(
                    "Gemini call failed (attempt %d/%d), retrying in %ds: %s",
                    attempt, _MAX_ATTEMPTS, delay, message[:180],
                )
                time.sleep(delay)
                continue
            logger.error("Gemini API error: %s", message)
            return None
    return None


def generate_business_insights(analytics_summary: Dict[str, Any]) -> str:
    """
    Generate a business insight report from calculated analytics data.
    Gemini is explicitly instructed not to invent statistics.
    """
    kpi = analytics_summary.get("kpi", {})
    prompt = f"""
You are a senior business analyst. Analyse the following REAL calculated business metrics
from a small business sales dataset. Do NOT invent any numbers or statistics.
If a metric is None or missing, say so rather than guessing.
All monetary values are in Indian Rupees (INR, ₹). Use ₹ symbol when referring to any amounts.

MEASURED KPIs:
- Total Revenue: ₹{kpi.get('total_revenue')}
- Total Profit: ₹{kpi.get('total_profit')}
- Total Orders: {kpi.get('total_orders')}
- Total Units Sold: {kpi.get('total_units_sold')}
- Average Order Value: ₹{kpi.get('avg_order_value')}
- Profit Margin: {kpi.get('profit_margin')}%
- Revenue Growth (period-over-period): {kpi.get('revenue_growth')}%
- Best-Selling Product: {kpi.get('best_selling_product')}
- Top Region: {kpi.get('top_region')}
REVENUE TREND (last 12 periods):
{json.dumps(analytics_summary.get('revenue_trend', []), indent=2)}

TOP CATEGORIES:
{json.dumps(analytics_summary.get('top_categories', []), indent=2)}

TOP PRODUCTS:
{json.dumps(analytics_summary.get('top_products', []), indent=2)}

REGION BREAKDOWN:
{json.dumps(analytics_summary.get('regions', []), indent=2)}

Provide a structured business analysis with these sections:
1. **Executive Summary** – 2-3 sentences on overall performance
2. **Revenue & Profitability** – Key findings from the numbers above
3. **Product Performance** – Which products stand out (good or bad)
4. **Regional Performance** – Notable regional patterns
5. **Trends** – What the revenue trend shows
6. **Potential Issues** – Any warning signs in the data
7. **Growth Opportunities** – Practical opportunities visible in the data

Base every statement on the provided numbers. Mark any inference clearly as an inference.
"""
    result = _call_gemini(prompt)
    if not result:
        return UNAVAILABLE_MSG
    return result


def generate_recommendations(analytics_summary: Dict[str, Any]) -> str:
    """Generate actionable business recommendations."""
    kpi = analytics_summary.get("kpi", {})
    prompt = f"""
You are a business strategy consultant. Based on the following REAL metrics from a small
business sales dataset, provide practical and actionable recommendations.
Do NOT fabricate statistics. If you need a number that is not provided, say so.
All monetary values are in Indian Rupees (INR, ₹). Use ₹ symbol for all amounts.

MEASURED KPIs:
{json.dumps(kpi, indent=2)}

TOP PRODUCTS:
{json.dumps(analytics_summary.get('top_products', [])[:5], indent=2)}

TOP CATEGORIES:
{json.dumps(analytics_summary.get('top_categories', [])[:5], indent=2)}

REGIONS:
{json.dumps(analytics_summary.get('regions', []), indent=2)}

Provide exactly 6 actionable recommendations in this format:
{{
  "recommendations": [
    {{
      "title": "Short title",
      "priority": "High | Medium | Low",
      "category": "Products | Revenue | Customers | Regions | Inventory | Marketing",
      "recommendation": "Clear, specific action the business owner can take",
      "rationale": "Why this is suggested based on the data above"
    }}
  ]
}}

Respond with valid JSON only. Do not add markdown code fences.
"""
    result = _call_gemini(prompt)
    if not result:
        return json.dumps({"recommendations": [], "error": UNAVAILABLE_MSG})

    # Validate JSON
    try:
        cleaned = result.strip().lstrip("```json").lstrip("```").rstrip("```").strip()
        parsed = json.loads(cleaned)
        return json.dumps(parsed)
    except json.JSONDecodeError:
        logger.warning("Gemini returned non-JSON for recommendations, returning raw text")
        return json.dumps({"recommendations": [], "raw": result})


def answer_business_question(
    question: str, analytics_summary: Dict[str, Any]
) -> str:
    """Answer a specific business question grounded in real data."""
    prompt = f"""
You are a helpful business data analyst. A business owner is asking a question about their
sales data. Use ONLY the following measured metrics to answer. Do not invent data.
If the answer cannot be determined from the provided data, say so clearly.
All monetary values are in Indian Rupees (INR, ₹). Always use ₹ symbol when mentioning amounts.

MEASURED METRICS:
{json.dumps(analytics_summary, indent=2)}

BUSINESS OWNER'S QUESTION:
{question}

Provide a clear, concise, and helpful answer. If you reference a number, it must come
from the metrics above. Keep your answer under 200 words unless the question requires more.
"""
    result = _call_gemini(prompt)
    if not result:
        return UNAVAILABLE_MSG
    return result


# ──────────────────────────────────────────────
# Anomaly explanations
# ──────────────────────────────────────────────

def _money(value) -> str:
    if value is None:
        return "N/A"
    try:
        v = float(value)
        if abs(v) >= 10_000_000:
            return f"₹{v/10_000_000:.2f} Cr"
        if abs(v) >= 100_000:
            return f"₹{v/100_000:.2f} L"
        if abs(v) >= 1_000:
            return f"₹{v/1_000:.1f}K"
        return f"₹{v:,.2f}"
    except (TypeError, ValueError):
        return str(value)


def explain_anomalies(payload: Dict[str, Any]) -> str:
    """Explain anomalies that were detected statistically, never invent them."""
    anomalies = payload.get("anomalies") or []

    if not anomalies:
        note = payload.get("note")
        if note:
            return f"Anomaly check: {note}"
        return (
            f"No revenue anomalies crossed the threshold. Checked "
            f"{payload.get('checked', 0)} {payload.get('granularity', '')} periods against a "
            f"{_money(payload.get('baseline_revenue'))} baseline."
        )

    prompt = f"""
You are a sales analyst. The anomalies below were DETECTED IN PYTHON from real sales
data. Explain them using only these figures. Never invent a number.
All monetary values are in Indian Rupees (INR, ₹). Always use the ₹ symbol when mentioning any amount, never $.

METHOD: {payload.get('method')} on {payload.get('granularity')} buckets
BASELINE (median) REVENUE: {payload.get('baseline_revenue')}
RANGE: {payload.get('period_start')} to {payload.get('period_end')}
BUSINESS CONTEXT: {json.dumps(payload.get('context', {}), indent=2)}
ANOMALIES: {json.dumps(anomalies, indent=2)}

For each anomaly, most severe first:
- **Period** and what happened (drop or spike, with the percentage)
- **Likely drivers** to check, each clearly marked as a hypothesis
- **What to verify** in the data (order count, category mix, region, pricing)

Finish with a short "Patterns to watch" section. Keep it under 350 words.
"""
    result = _call_gemini(prompt)
    if result:
        return result

    # Deterministic fallback: state the measured facts, clearly not AI prose.
    lines = ["AI explanation is unavailable right now. Measured findings:"]
    for a in anomalies[:6]:
        lines.append(
            f"- {a['period']}: revenue {_money(a['revenue'])} vs baseline "
            f"{_money(a['expected'])} ({a['deviation_pct']:+.1f}%, {a['direction']}) "
            f"across {a['orders']} orders."
        )
    return "\n".join(lines)


# ──────────────────────────────────────────────
# What-if simulation explanations
# ──────────────────────────────────────────────

def explain_simulation(payload: Dict[str, Any]) -> str:
    """Explain a projection that simulation_service already calculated."""
    if payload.get("error"):
        return payload.get("message", "The simulation could not run.")

    inputs = payload.get("inputs", {})
    delta = payload.get("delta", {})
    prompt = f"""
You are a business analyst. A projection was CALCULATED IN PYTHON from the company's
real sales data. Explain what it means. Do not invent numbers; use only these.

ASSUMPTIONS GIVEN BY THE USER: {json.dumps(inputs)}
BASELINE: {json.dumps(payload.get('baseline', {}))}
PROJECTED: {json.dumps(payload.get('scenario', {}))}
CHANGE: {json.dumps(delta)}
BREAK-EVEN VOLUME CHANGE NEEDED TO HOLD REVENUE AT THIS PRICE: {payload.get('break_even_volume_pct')}%
PER-CATEGORY IMPACT: {json.dumps(payload.get('categories', []), indent=2)}
MODELLING NOTES: {payload.get('assumptions')}

Write:
1. **Bottom line** - one sentence on the projected profit and revenue change
2. **What drives it** - the arithmetic behind the result
3. **Risks** - especially the volume assumption; note that demand response is not predicted
4. **What to check before acting** - two or three concrete checks

Under 300 words. Mark inferences as inferences.
"""
    result = _call_gemini(prompt)
    if result:
        return result

    return (
        "AI explanation is unavailable right now. Calculated projection: "
        f"revenue {_money(payload.get('baseline', {}).get('revenue'))} to "
        f"{_money(payload.get('scenario', {}).get('revenue'))} "
        f"({delta.get('revenue_pct')}%), profit "
        f"{_money(payload.get('baseline', {}).get('profit'))} to "
        f"{_money(payload.get('scenario', {}).get('profit'))} "
        f"({delta.get('profit_pct')}%). Volume change needed to hold revenue: "
        f"{payload.get('break_even_volume_pct')}%."
    )


# ──────────────────────────────────────────────
# Periodic report generation
# ──────────────────────────────────────────────

def generate_period_report(metrics: Dict[str, Any]) -> str:
    """Write the narrative for a weekly/monthly report from computed metrics."""
    if metrics.get("error"):
        return metrics.get("message", "The report could not be generated.")

    prompt = f"""
You are the analyst preparing a {metrics.get('period')} business report for a small
business owner. Every figure below was calculated in Python from their uploaded sales.
Use only these numbers. If something is missing, say so rather than guessing.

PERIOD: {metrics.get('period_start')} to {metrics.get('period_end')}
PREVIOUS PERIOD: {metrics.get('previous_period_start')} to {metrics.get('previous_period_end')}
CURRENT: {json.dumps(metrics.get('current', {}), indent=2)}
PREVIOUS: {json.dumps(metrics.get('previous', {}), indent=2)}
CHANGE: {json.dumps(metrics.get('change', {}))}

Write a structured report with exactly these sections:
## Executive Summary
Two or three sentences on the period.
## Key Metrics
Revenue, profit, orders, average order value and the change versus the previous period.
## Drivers
What moved the numbers, based on products, categories and regions above.
## Risks
Warning signs visible in this data, or state plainly that none are visible.
## Recommended Actions
Three to five specific actions, each tied to a number above.

Under 450 words. No preamble, no sign-off.
"""
    result = _call_gemini(prompt)
    if result:
        return result

    current = metrics.get("current", {})
    change = metrics.get("change", {})
    return (
        f"## Executive Summary\nAI narrative is unavailable right now. The figures for "
        f"{metrics.get('period_start')} to {metrics.get('period_end')} are below.\n\n"
        f"## Key Metrics\n"
        f"- Revenue: {_money(current.get('revenue'))} ({change.get('revenue_pct')}% vs previous period)\n"
        f"- Profit: {_money(current.get('profit'))} ({change.get('profit_pct')}%)\n"
        f"- Orders: {current.get('orders')} ({change.get('orders_pct')}%)\n"
        f"- Average order value: {_money(current.get('avg_order_value'))} "
        f"({change.get('avg_order_value_pct')}%)\n"
    )


# ──────────────────────────────────────────────
# Gemini-powered column detection
# ──────────────────────────────────────────────

def gemini_detect_columns(columns: list, sample_rows: list) -> dict:
    """
    Ask Gemini to map unknown column names to canonical business fields.
    Returns a dict like {"revenue": "Total Billed Amount", "customer_name": "Client Name", ...}
    Only called when Python detection fails to find 'revenue'.
    """
    canonical_fields = [
        "order_id", "order_date", "product_name", "category",
        "quantity", "unit_price", "revenue", "cost", "profit",
        "customer_id", "customer_name", "region", "payment_method"
    ]

    sample_str = ""
    for i, row in enumerate(sample_rows[:3]):
        sample_str += f"Row {i+1}: {row}\n"

    prompt = f"""You are a business data analyst. I have a spreadsheet with these column headers:
{columns}

Here are sample data rows:
{sample_str}

Map each column to one of these standard business fields (use null if no match):
{canonical_fields}

Rules:
- "revenue" = any column representing money received/sales/income/billing amount
- "cost" = any column representing expenses/buying price/cost incurred
- "profit" = revenue minus cost / net income / net margin
- "customer_name" = person or company name who bought
- "product_name" = what was sold
- "order_date" = when the transaction happened
- Only map if you are confident (>80%)
- Each column can only map to ONE field
- Do NOT map the same field twice

Respond with ONLY valid JSON in this exact format, no markdown, no explanation:
{{"revenue": "column name or null", "cost": "column name or null", "profit": "column name or null", "order_date": "column name or null", "product_name": "column name or null", "category": "column name or null", "quantity": "column name or null", "unit_price": "column name or null", "customer_name": "column name or null", "customer_id": "column name or null", "region": "column name or null", "order_id": "column name or null", "payment_method": "column name or null"}}
"""
    result = _call_gemini(prompt)
    if not result:
        return {}

    try:
        # Strip markdown code fences if present
        cleaned = result.strip()
        if cleaned.startswith("```"):
            cleaned = "\n".join(cleaned.split("\n")[1:])
            if cleaned.endswith("```"):
                cleaned = cleaned[:-3]
        parsed = json.loads(cleaned.strip())
        # Filter out null values and validate column names exist
        valid = {}
        col_set = set(columns)
        for canonical, original in parsed.items():
            if original and original in col_set and canonical in [
                "order_id", "order_date", "product_name", "category", "quantity",
                "unit_price", "revenue", "cost", "profit", "customer_id",
                "customer_name", "region", "payment_method"
            ]:
                valid[canonical] = original
        logger.info("Gemini column mapping: %s", valid)
        return valid
    except Exception as exc:
        logger.warning("Gemini column detection failed to parse: %s | raw: %s", exc, result[:200])
        return {}
