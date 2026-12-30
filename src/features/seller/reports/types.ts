/** `GET /api/reports/mine` — the seller's own figures (web repo: modules/reports, `mineReport` + `json`). */
import type { GroupBy, ReportColumn, ReportFilters } from '@shared/reports';

/** `previous` / `change` are null for `live` / `pending` and while "compare" is off. `change` is a fraction (0.25 = +25 %). */
export interface ReportKpi {
  value: number | null;
  previous: number | null;
  change: number | null;
}

export type ReportKpiKey = 'views' | 'clicks' | 'shares' | 'inquiries' | 'per100' | 'live' | 'pending';

/** One bucket of the chart: a day / week / month, or a section / listing. */
export interface ReportPoint {
  key: string;
  label: string;
  value: number;
  previous?: number | null;
}

/** One listing of the table. `vertical` and `status` are labels ("Stone", "Live"). */
export interface ReportRow {
  id: string;
  ref: string | null;
  title: string;
  vertical: string;
  status: string;
  views: number;
  clicks: number;
  shares: number;
  inquiries: number;
  per100: number | null;
}

/** An inquiry the seller can already open — by reference only, never a buyer's details. */
export interface VisibleLead {
  ref: string;
  date: string;
  vertical: string;
  listing: string | null;
  stage: string;
}

export interface ReportFacet {
  value: string;
  label: string;
  count: number;
}

export interface MineReport {
  report: 'mine';
  filters: ReportFilters;
  /** Canonical query string of the same filters (defaults omitted). */
  query: string;
  range: { from: string; to: string; days: number; prevFrom: string; prevTo: string };
  kpis: Partial<Record<ReportKpiKey, ReportKpi>>;
  series: { groupBy: GroupBy; metric: string; kind: 'time' | 'group'; points: ReportPoint[] };
  breakdowns: { states?: { key: string; label: string; value: number }[]; visibleLeads?: VisibleLead[] };
  table: { columns: ReportColumn[]; sort: string; dir: 'asc' | 'desc'; rows: ReportRow[]; total: number; page: number; pageSize: number; pages: number };
  facets: { vertical?: ReportFacet[]; listing?: ReportFacet[] };
  labels: { listing?: string };
  notes: string[];
}
