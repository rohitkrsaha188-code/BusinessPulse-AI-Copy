export interface User {
  id: number;
  name: string;
  email: string;
  role: "owner" | "admin";
  created_at: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
}

export interface Dataset {
  id: number;
  filename: string;
  original_filename: string;
  file_type: string;
  file_size: number;
  total_rows: number;
  valid_rows: number;
  invalid_rows: number;
  status: "pending" | "processing" | "completed" | "failed";
  error_message?: string;
  created_at: string;
}

export interface KPISummary {
  total_revenue: number | null;
  total_profit: number | null;
  total_orders: number;
  total_units_sold: number | null;
  avg_order_value: number | null;
  profit_margin: number | null;
  revenue_growth: number | null;
  best_selling_product: string | null;
  top_region: string | null;
}

export interface RevenueTrendPoint {
  period: string;
  revenue: number;
  profit?: number;
  orders: number;
}

export interface CategoryBreakdown {
  category: string;
  revenue: number;
  orders: number;
  units_sold: number;
}

export interface ProductPerformance {
  product_name: string;
  category: string | null;
  revenue: number;
  units_sold: number;
  profit: number | null;
  orders: number;
}

export interface CustomerPerformance {
  customer_name: string | null;
  customer_id: string | null;
  total_revenue: number;
  total_orders: number;
  avg_order_value: number;
}

export interface RegionPerformance {
  region: string;
  revenue: number;
  orders: number;
  profit: number | null;
}

export interface AIInsight {
  id: number;
  insight_type: "analysis" | "recommendations" | "chat";
  prompt?: string;
  content: string;
  created_at: string;
  dataset_id?: number;
}

export interface DatasetPreview {
  dataset_id: number;
  columns: string[];
  rows: Record<string, unknown>[];
  total_rows: number;
  valid_rows: number;
  invalid_rows: number;
  missing_columns: string[];
  detected_columns: Record<string, string>;
}

export interface RevenueAnomaly {
  period: string;
  revenue: number;
  expected: number;
  deviation_pct: number;
  direction: "spike" | "drop";
  score: number;
  orders: number;
}

export interface AnomalyResponse {
  granularity: "daily" | "weekly" | null;
  points: number;
  method?: string;
  baseline_revenue: number | null;
  period_start?: string;
  period_end?: string;
  checked?: number;
  note?: string;
  anomalies: RevenueAnomaly[];
  context?: Record<string, unknown>;
  explanation: string;
}

export interface SimulationResult {
  inputs: {
    price_change_pct: number;
    quantity_change_pct: number;
    cost_change_pct: number;
  };
  baseline: {
    revenue: number;
    cost: number | null;
    profit: number | null;
    profit_margin_pct: number | null;
  };
  scenario: {
    revenue: number;
    cost: number | null;
    profit: number | null;
    profit_margin_pct: number | null;
  };
  delta: {
    revenue: number;
    revenue_pct: number | null;
    cost: number | null;
    profit: number | null;
    profit_pct: number | null;
  };
  break_even_volume_pct: number | null;
  categories: Array<{
    category: string;
    baseline_revenue: number;
    scenario_revenue: number;
    delta: number;
  }>;
  orders_baseline: number;
  assumptions: string;
  explanation: string;
}

export interface PeriodMetrics {
  revenue: number | null;
  profit: number | null;
  profit_margin_pct: number | null;
  orders: number;
  units_sold: number | null;
  avg_order_value: number | null;
  top_products: Record<string, number>;
  top_categories: Record<string, number>;
  top_regions: Record<string, number>;
}

export interface BusinessReport {
  id: number;
  report_type: "weekly" | "monthly";
  title: string | null;
  period_start: string | null;
  period_end: string | null;
  content: string;
  metrics: {
    period: string;
    period_start: string;
    period_end: string;
    previous_period_start: string;
    previous_period_end: string;
    current: PeriodMetrics;
    previous: PeriodMetrics;
    change: {
      revenue_pct: number | null;
      profit_pct: number | null;
      orders_pct: number | null;
      avg_order_value_pct: number | null;
    };
    title?: string;
  };
  dataset_id: number | null;
  created_at: string;
}
