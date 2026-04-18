import { apiClient } from './client'

export type DailyReportSummary = {
  total_visitors: number
  average_wait_seconds: number | null
  average_service_seconds: number | null
  total_skipped: number
  total_transfers: number
}

export type OfficerPerformanceRow = {
  user_id: number
  user_name: string
  email: string
  total_started: number
  total_completed: number
  average_wait_seconds: number | null
  average_service_seconds: number | null
  skip_count: number
  transfer_count: number
}

export type DailyReport = {
  date: string
  summary: DailyReportSummary
  officer_performance: OfficerPerformanceRow[]
}

export type ServiceReportRow = {
  service_id: number
  service_code: string
  service_name: string
  total_visitors: number
  average_wait_seconds: number | null
  average_service_seconds: number | null
  total_skipped: number
  transfer_in_count: number
  transfer_out_count: number
  total_transfers: number
}

export type ReportRangeFilters = {
  date_from: string
  date_to: string
  location_id?: number
  service_id?: number
}

export type OfficerReportFilters = ReportRangeFilters & {
  user_id?: number
}

export async function fetchDailyReport(date: string, filters?: { location_id?: number; service_id?: number }) {
  const response = await apiClient.get<{ data: DailyReport }>('/reports/daily', {
    params: { date, ...filters },
  })
  return response.data.data
}

export async function fetchServiceReport(filters: ReportRangeFilters) {
  const response = await apiClient.get<{ data: ServiceReportRow[] }>('/reports/services', {
    params: filters,
  })
  return response.data.data
}

export async function fetchOfficerReport(filters: OfficerReportFilters) {
  const response = await apiClient.get<{ data: OfficerPerformanceRow[] }>('/reports/officers', {
    params: filters,
  })
  return response.data.data
}
