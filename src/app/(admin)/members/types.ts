import type { DueStatus } from '@/lib/format';

export interface Plan {
  id: string;
  name: string;
  price: number;
  duration_days: number;
}

/** Uma linha da view `member_overview`. */
export interface MemberRow {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
  status: 'active' | 'archived';
  due_day: number | null;
  effective_due_day: number | null;
  has_phone: boolean;
  subscription_id: string | null;
  start_date: string | null;
  end_date: string | null;
  plan_id: string | null;
  plan_name: string | null;
  plan_price: number | null;
  days_left: number | null;
  due_status: DueStatus;
}

export type SortField = 'end_date' | 'name';
export type View = 'active' | 'archived';
export type Flash = { tone: 'success' | 'error' | 'info'; text: string } | null;
