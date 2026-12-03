"""
report_service.py
Generates PDF business reports using ReportLab.
"""
from __future__ import annotations

import io
from typing import Dict, Any, Optional
from datetime import datetime

from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
)
from reportlab.lib.enums import TA_CENTER, TA_LEFT


NAVY = colors.HexColor("#0f172a")
BLUE = colors.HexColor("#3b82f6")
PURPLE = colors.HexColor("#8b5cf6")
LIGHT_GRAY = colors.HexColor("#f1f5f9")
WHITE = colors.white
TEXT_GRAY = colors.HexColor("#64748b")


def _fmt(val: Optional[float], prefix: str = "₹", suffix: str = "") -> str:
    if val is None:
        return "N/A"
    if abs(val) >= 10_000_000:
        return f"{prefix}{val/10_000_000:.2f} Cr{suffix}"
    if abs(val) >= 100_000:
        return f"{prefix}{val/100_000:.2f} L{suffix}"
    if abs(val) >= 1_000:
        return f"{prefix}{val/1_000:.1f}K{suffix}"
    return f"{prefix}{val:,.2f}{suffix}"


def generate_pdf_report(
    analytics: Dict[str, Any],
    ai_insights: Optional[str],
    ai_recommendations_raw: Optional[str],
    business_name: str = "Your Business",
    date_range: Optional[str] = None,
) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=2 * cm,
        leftMargin=2 * cm,
        topMargin=2 * cm,
        bottomMargin=2 * cm,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("Title", fontSize=22, textColor=NAVY, spaceAfter=6, alignment=TA_CENTER, fontName="Helvetica-Bold")
    subtitle_style = ParagraphStyle("Subtitle", fontSize=11, textColor=TEXT_GRAY, spaceAfter=20, alignment=TA_CENTER)
    h2_style = ParagraphStyle("H2", fontSize=14, textColor=NAVY, spaceBefore=18, spaceAfter=8, fontName="Helvetica-Bold")
    body_style = ParagraphStyle("Body", fontSize=10, textColor=NAVY, spaceAfter=6, leading=16)
    small_style = ParagraphStyle("Small", fontSize=9, textColor=TEXT_GRAY, spaceAfter=4)

    story = []

    # Header
    story.append(Spacer(1, 0.5 * cm))
    story.append(Paragraph("BusinessPulse AI", title_style))
    story.append(Paragraph(f"Business Performance Report – {business_name}", subtitle_style))
    if date_range:
        story.append(Paragraph(f"Period: {date_range}", small_style))
    story.append(Paragraph(f"Generated: {datetime.now().strftime('%B %d, %Y %H:%M')}", small_style))
    story.append(HRFlowable(width="100%", thickness=2, color=BLUE, spaceAfter=14))

    kpi = analytics.get("kpi", {})

    # KPI summary table
    story.append(Paragraph("Key Performance Indicators", h2_style))
    kpi_data = [
        ["Metric", "Value"],
        ["Total Revenue", _fmt(kpi.get("total_revenue"))],
        ["Total Profit", _fmt(kpi.get("total_profit"))],
        ["Total Orders", str(kpi.get("total_orders", "N/A"))],
        ["Total Units Sold", str(kpi.get("total_units_sold", "N/A"))],
        ["Average Order Value", _fmt(kpi.get("avg_order_value"))],
        ["Profit Margin", f"{kpi.get('profit_margin', 'N/A')}%" if kpi.get("profit_margin") is not None else "N/A"],
        ["Revenue Growth (PoP)", f"{kpi.get('revenue_growth', 'N/A')}%" if kpi.get("revenue_growth") is not None else "N/A"],
        ["Best-Selling Product", str(kpi.get("best_selling_product", "N/A"))],
        ["Top Region", str(kpi.get("top_region", "N/A"))],
    ]
    kpi_table = Table(kpi_data, colWidths=[8 * cm, 8 * cm])
    kpi_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("TEXTCOLOR", (0, 0), (-1, 0), WHITE),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, 0), 11),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [WHITE, LIGHT_GRAY]),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
        ("FONTSIZE", (0, 1), (-1, -1), 10),
        ("PADDING", (0, 0), (-1, -1), 8),
        ("ALIGN", (1, 0), (1, -1), "RIGHT"),
    ]))
    story.append(kpi_table)
    story.append(Spacer(1, 0.5 * cm))

    # Top products
    products = analytics.get("top_products", [])
    if products:
        story.append(Paragraph("Top Products by Revenue", h2_style))
        prod_data = [["Product", "Category", "Revenue", "Units Sold", "Profit"]]
        for p in products[:10]:
            prod_data.append([
                p.get("product_name", "N/A")[:30],
                (p.get("category") or "N/A")[:20],
                _fmt(p.get("revenue")),
                str(p.get("units_sold", "N/A")),
                _fmt(p.get("profit")),
            ])
        prod_table = Table(prod_data, colWidths=[5.5 * cm, 3.5 * cm, 3 * cm, 2.5 * cm, 2.5 * cm])
        prod_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), PURPLE),
            ("TEXTCOLOR", (0, 0), (-1, 0), WHITE),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [WHITE, LIGHT_GRAY]),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#e2e8f0")),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("PADDING", (0, 0), (-1, -1), 6),
            ("ALIGN", (2, 0), (-1, -1), "RIGHT"),
        ]))
        story.append(prod_table)
        story.append(Spacer(1, 0.5 * cm))

    # Category breakdown
    cats = analytics.get("top_categories", [])
    if cats:
        story.append(Paragraph("Sales by Category", h2_style))
        cat_data = [["Category", "Revenue", "Orders", "Units Sold"]]
        for c in cats[:8]:
            cat_data.append([
                c.get("category", "N/A"),
                _fmt(c.get("revenue")),
                str(c.get("orders", "N/A")),
                str(c.get("units_sold", "N/A")),
            ])
        cat_table = Table(cat_data, colWidths=[6 * cm, 4 * cm, 3 * cm, 4 * cm])
        cat_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), BLUE),
            ("TEXTCOLOR", (0, 0), (-1, 0), WHITE),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [WHITE, LIGHT_GRAY]),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#e2e8f0")),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("PADDING", (0, 0), (-1, -1), 6),
            ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
        ]))
        story.append(cat_table)
        story.append(Spacer(1, 0.5 * cm))

    # AI Insights
    if ai_insights and ai_insights != "AI insights are temporarily unavailable.":
        story.append(Paragraph("AI Business Insights", h2_style))
        # Sanitise markdown-like bold markers
        clean = ai_insights.replace("**", "").replace("##", "").replace("#", "")
        for para in clean.split("\n"):
            para = para.strip()
            if para:
                story.append(Paragraph(para, body_style))
        story.append(Spacer(1, 0.5 * cm))

    # Footer
    story.append(HRFlowable(width="100%", thickness=1, color=TEXT_GRAY, spaceAfter=6))
    story.append(Paragraph(
        "This report was generated by BusinessPulse AI. "
        "AI recommendations are based on the uploaded data and are for informational purposes only.",
        small_style,
    ))

    doc.build(story)
    return buffer.getvalue()
