from pydantic import BaseModel
from typing import Optional, List, Dict, Any


class KPISummary(BaseModel):
    total_revenue: Optional[float]
    total_profit: Optional[float]
    total_orders: int
    total_units_sold: Optional[float]
    avg_order_value: Optional[float]
    profit_margin: Optional[float]
    revenue_growth: Optional[float]
    best_selling_product: Optional[str]
    top_region: Optional[str]


class RevenueTrendPoint(BaseModel):
    period: str
    revenue: float
    profit: Optional[float] = None
    orders: int = 0


class CategoryBreakdown(BaseModel):
    category: str
    revenue: float
    orders: int
    units_sold: float


class ProductPerformance(BaseModel):
    product_name: str
    category: Optional[str]
    revenue: float
    units_sold: float
    profit: Optional[float]
    orders: int


class CustomerPerformance(BaseModel):
    customer_name: Optional[str]
    customer_id: Optional[str]
    total_revenue: float
    total_orders: int
    avg_order_value: float


class RegionPerformance(BaseModel):
    region: str
    revenue: float
    orders: int
    profit: Optional[float]


class AnalyticsFilter(BaseModel):
    dataset_id: Optional[int] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    category: Optional[str] = None
    region: Optional[str] = None
    product: Optional[str] = None
