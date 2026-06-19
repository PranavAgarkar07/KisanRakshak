export interface District {
  id: string;
  name: string;
  state: string;
  lat: number;
  lng: number;
  farmer_population: number;
}

export interface FeatureContribution {
  name: string;
  value: number;
  contribution: number;
  unit: string;
  impact_direction: 'positive' | 'negative';
}

export interface CDIResult {
  district_id: string;
  district_name: string;
  state: string;
  cdi_score: number;
  alert_level: 'critical' | 'high' | 'medium' | 'low';
  trend: 'up' | 'down' | 'stable';
  trend_pct: number;
  feature_breakdown: FeatureContribution[];
  last_updated: string;
}

export interface CDIHistoryPoint {
  date: string;
  cdi_score: number;
  alert_level: string;
}

export interface Alert {
  id: string;
  district_id: string;
  district_name: string;
  cdi_score: number;
  alert_level: string;
  triggered_at: string;
  acknowledged: boolean;
}

export interface DistrictMetrics {
  prices: { commodity: string; modal_price: number; date: string; arrivals: number }[];
  rainfall: { date: string; rainfall_mm: number }[];
  ndvi: { date: string; ndvi: number }[];
  groundwater: { value: number; unit: string } | null;
}

export interface CDIRanking {
  rank: number;
  district_id: string;
  district_name: string;
  state: string;
  cdi_score: number;
  alert_level: string;
  trend: string;
  trend_pct: number;
}

export interface NotificationRecipient {
  id: string;
  name: string;
  designation: string;
  email: string;
  phone: string;
  district_id: string | null;
}

export interface Notification {
  id: string;
  district_id: string;
  district_name: string;
  cdi_score: number;
  alert_level: string;
  triggered_at: string;
  sent_at: string | null;
  delivered_at: string | null;
  status: 'pending' | 'generating_pdf' | 'sending' | 'sent' | 'delivered' | 'failed';
  delivery_method: 'email' | 'sms' | 'both';
  report_url: string;
  error_message: string;
  recipients_snapshot: { name: string; designation: string; email: string }[];
}

export interface CDISnapshot {
  snapshot_date: string;
  rankings: CDIRanking[];
  alerts: Alert[];
}

export interface Authority {
  id: string;
  name: string;
  designation: string;
  email: string;
  phone: string;
  district_id: string | null;
}
