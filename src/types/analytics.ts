export type TimeRange =
  | "7d"
  | "30d"
  | "lastMonth"
  | "90d"
  | "180d"
  | "365d";

export type RevenueChartPoint = {
  date: string;
  dineIn: number;
  delivery: number;
  total: number;
  label: string;
};

export type RevenueAnalyticsData = {
  data: RevenueChartPoint[];
  growth: number | null;
  totalRevenue: number;
  peakOrderingHour: string;
};

export type TopDishItem = {
  label: string;
  quantity: number;
};

export type OrdersByTypeItem = {
  period: string;
  dineIn: number;
  delivery: number;
  total: number;
};

export type AnalyticsPanelErrors = {
  revenue: boolean;
  topDishes: boolean;
  ordersByType: boolean;
};

export type BaseDashboardProps = {
  title: string;
  timeRange: string;
  rangeLabel?: string;
  totalRevenue?: number;
  growth?: number | null;
  peakOrderingHour?: string;
  topDish?: TopDishItem | null;
  chartData?: RevenueChartPoint[];
  orderByType?: OrdersByTypeItem[];
  topDishes?: TopDishItem[];
  role?: string;
  panelErrors?: Partial<AnalyticsPanelErrors>;
};

export type DashboardCardProps = {
  timeRange: string;
  rangeLabel: string;
  totalRevenue: number;
  growth: number | null;
  role?: string;
  peakOrderingHour?: string;
  topDish?: TopDishItem | null;
  revenueUnavailable?: boolean;
  topDishUnavailable?: boolean;
};
