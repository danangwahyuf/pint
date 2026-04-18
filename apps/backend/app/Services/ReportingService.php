<?php

namespace App\Services;

use App\Domain\Queue\QueueEventType;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class ReportingService extends BaseService
{
    public function getDailyReport(int $tenantId, array $filters): array
    {
        $date = $filters['date'];

        $ticketSummary = $this->applyTicketFilters(
            DB::table('queue_tickets as qt')->whereDate('qt.queue_date', $date),
            $tenantId,
            $filters
        )
            ->selectRaw('COUNT(*) as total_visitors')
            ->selectRaw($this->averageDurationSelect('qt.waiting_at', 'qt.serving_started_at', 'average_wait_seconds'))
            ->selectRaw($this->averageDurationSelect('qt.serving_started_at', 'qt.completed_at', 'average_service_seconds'))
            ->selectRaw("SUM(CASE WHEN qt.status = 'SKIPPED' THEN 1 ELSE 0 END) as total_skipped")
            ->first();

        $transferCount = $this->applyTransferFilters(
            DB::table('queue_transfers as qtr')
                ->join('queue_tickets as qt', 'qt.id', '=', 'qtr.queue_ticket_id')
                ->whereDate('qt.queue_date', $date),
            $tenantId,
            $filters
        )
            ->count();

        return [
            'date' => $date,
            'summary' => [
                'total_visitors' => (int) ($ticketSummary->total_visitors ?? 0),
                'average_wait_seconds' => $this->toFloat($ticketSummary->average_wait_seconds),
                'average_service_seconds' => $this->toFloat($ticketSummary->average_service_seconds),
                'total_skipped' => (int) ($ticketSummary->total_skipped ?? 0),
                'total_transfers' => $transferCount,
            ],
            'officer_performance' => $this->getOfficerReport($tenantId, [
                'date_from' => $date,
                'date_to' => $date,
                'location_id' => $filters['location_id'] ?? null,
                'service_id' => $filters['service_id'] ?? null,
            ]),
        ];
    }

    public function getServiceReport(int $tenantId, array $filters): array
    {
        $serviceQuery = DB::table('queue_tickets as qt')
            ->join('services as s', 's.id', '=', 'qt.service_id');

        $this->applyQueueDateRange($serviceQuery, 'qt.queue_date', $filters['date_from'], $filters['date_to']);

        $tickets = $this->applyTicketFilters($serviceQuery, $tenantId, $filters)
            ->selectRaw('s.id as service_id, s.code as service_code, s.name as service_name')
            ->selectRaw('COUNT(*) as total_visitors')
            ->selectRaw($this->averageDurationSelect('qt.waiting_at', 'qt.serving_started_at', 'average_wait_seconds'))
            ->selectRaw($this->averageDurationSelect('qt.serving_started_at', 'qt.completed_at', 'average_service_seconds'))
            ->selectRaw("SUM(CASE WHEN qt.status = 'SKIPPED' THEN 1 ELSE 0 END) as total_skipped")
            ->groupBy('s.id', 's.code', 's.name')
            ->orderBy('s.name')
            ->get();

        $transferInQuery = DB::table('queue_transfers as qtr')
            ->join('queue_tickets as qt', 'qt.id', '=', 'qtr.queue_ticket_id');
        $this->applyQueueDateRange($transferInQuery, 'qt.queue_date', $filters['date_from'], $filters['date_to']);

        $transferStats = $this->applyTransferFilters($transferInQuery, $tenantId, $filters)
            ->selectRaw('qtr.to_service_id as service_id, COUNT(*) as transfer_in_count')
            ->groupBy('qtr.to_service_id')
            ->pluck('transfer_in_count', 'service_id');

        $transferOutQuery = DB::table('queue_transfers as qtr')
            ->join('queue_tickets as qt', 'qt.id', '=', 'qtr.queue_ticket_id');
        $this->applyQueueDateRange($transferOutQuery, 'qt.queue_date', $filters['date_from'], $filters['date_to']);

        $transferOutStats = $this->applyTransferFilters($transferOutQuery, $tenantId, $filters)
            ->selectRaw('qtr.from_service_id as service_id, COUNT(*) as transfer_out_count')
            ->groupBy('qtr.from_service_id')
            ->pluck('transfer_out_count', 'service_id');

        return $tickets->map(function ($row) use ($transferStats, $transferOutStats) {
            return [
                'service_id' => (int) $row->service_id,
                'service_code' => $row->service_code,
                'service_name' => $row->service_name,
                'total_visitors' => (int) $row->total_visitors,
                'average_wait_seconds' => $this->toFloat($row->average_wait_seconds),
                'average_service_seconds' => $this->toFloat($row->average_service_seconds),
                'total_skipped' => (int) $row->total_skipped,
                'transfer_in_count' => (int) ($transferStats[$row->service_id] ?? 0),
                'transfer_out_count' => (int) ($transferOutStats[$row->service_id] ?? 0),
                'total_transfers' => (int) (($transferStats[$row->service_id] ?? 0) + ($transferOutStats[$row->service_id] ?? 0)),
            ];
        })->all();
    }

    public function getOfficerReport(int $tenantId, array $filters): array
    {
        $baseQuery = DB::table('queue_events as qe')
            ->join('queue_tickets as qt', 'qt.id', '=', 'qe.queue_ticket_id')
            ->join('users as u', 'u.id', '=', 'qe.user_id')
            ->where('qe.event_type', QueueEventType::SERVING_STARTED->value);
        $this->applyQueueDateRange($baseQuery, 'qt.queue_date', $filters['date_from'], $filters['date_to']);

        $officerStats = $this->applyTicketFilters($baseQuery, $tenantId, $filters)
            ->when($filters['user_id'] ?? null, fn (Builder $query, $userId) => $query->where('u.id', $userId))
            ->selectRaw('u.id as user_id, u.name as user_name, u.email')
            ->selectRaw('COUNT(DISTINCT qt.id) as total_started')
            ->selectRaw("SUM(CASE WHEN qt.completed_at IS NOT NULL THEN 1 ELSE 0 END) as total_completed")
            ->selectRaw($this->averageDurationSelect('qt.waiting_at', 'qt.serving_started_at', 'average_wait_seconds'))
            ->selectRaw($this->averageDurationSelect('qt.serving_started_at', 'qt.completed_at', 'average_service_seconds'))
            ->groupBy('u.id', 'u.name', 'u.email')
            ->orderBy('u.name')
            ->get();

        $skippedQuery = DB::table('queue_events as qe')
            ->join('queue_tickets as qt', 'qt.id', '=', 'qe.queue_ticket_id')
            ->where('qe.event_type', QueueEventType::SKIPPED->value);
        $this->applyQueueDateRange($skippedQuery, 'qt.queue_date', $filters['date_from'], $filters['date_to']);

        $skippedByOfficer = $this->applyTicketFilters($skippedQuery, $tenantId, $filters)
            ->when($filters['user_id'] ?? null, fn (Builder $query, $userId) => $query->where('qe.user_id', $userId))
            ->selectRaw('qe.user_id, COUNT(*) as skip_count')
            ->groupBy('qe.user_id')
            ->pluck('skip_count', 'qe.user_id');

        $transferQuery = DB::table('queue_transfers as qtr')
            ->join('queue_tickets as qt', 'qt.id', '=', 'qtr.queue_ticket_id');
        $this->applyQueueDateRange($transferQuery, 'qt.queue_date', $filters['date_from'], $filters['date_to']);

        $transferredByOfficer = $this->applyTicketFilters($transferQuery, $tenantId, $filters)
            ->when($filters['user_id'] ?? null, fn (Builder $query, $userId) => $query->where('qtr.transferred_by_user_id', $userId))
            ->selectRaw('qtr.transferred_by_user_id as user_id, COUNT(*) as transfer_count')
            ->groupBy('qtr.transferred_by_user_id')
            ->pluck('transfer_count', 'user_id');

        return $officerStats->map(function ($row) use ($skippedByOfficer, $transferredByOfficer) {
            return [
                'user_id' => (int) $row->user_id,
                'user_name' => $row->user_name,
                'email' => $row->email,
                'total_started' => (int) $row->total_started,
                'total_completed' => (int) $row->total_completed,
                'average_wait_seconds' => $this->toFloat($row->average_wait_seconds),
                'average_service_seconds' => $this->toFloat($row->average_service_seconds),
                'skip_count' => (int) ($skippedByOfficer[$row->user_id] ?? 0),
                'transfer_count' => (int) ($transferredByOfficer[$row->user_id] ?? 0),
            ];
        })->all();
    }

    private function applyTicketFilters(Builder $query, int $tenantId, array $filters): Builder
    {
        return $query
            ->where('qt.tenant_id', $tenantId)
            ->when($filters['location_id'] ?? null, fn (Builder $builder, $locationId) => $builder->where('qt.location_id', $locationId))
            ->when($filters['service_id'] ?? null, fn (Builder $builder, $serviceId) => $builder->where('qt.service_id', $serviceId));
    }

    private function applyTransferFilters(Builder $query, int $tenantId, array $filters): Builder
    {
        return $query
            ->where('qtr.tenant_id', $tenantId)
            ->when($filters['location_id'] ?? null, fn (Builder $builder, $locationId) => $builder->where('qt.location_id', $locationId))
            ->when($filters['service_id'] ?? null, fn (Builder $builder, $serviceId) => $builder->where(function (Builder $nested) use ($serviceId) {
                $nested->where('qtr.from_service_id', $serviceId)
                    ->orWhere('qtr.to_service_id', $serviceId);
            }));
    }

    private function applyQueueDateRange(Builder $query, string $column, string $dateFrom, string $dateTo): Builder
    {
        return $query
            ->whereDate($column, '>=', $dateFrom)
            ->whereDate($column, '<=', $dateTo);
    }

    private function averageDurationSelect(string $startColumn, string $endColumn, string $alias): string
    {
        $diffExpression = $this->durationDiffExpression($startColumn, $endColumn);

        return "AVG(CASE WHEN {$startColumn} IS NOT NULL AND {$endColumn} IS NOT NULL THEN {$diffExpression} END) as {$alias}";
    }

    private function durationDiffExpression(string $startColumn, string $endColumn): string
    {
        return match (DB::connection()->getDriverName()) {
            'sqlite' => "(strftime('%s', {$endColumn}) - strftime('%s', {$startColumn}))",
            default => "TIMESTAMPDIFF(SECOND, {$startColumn}, {$endColumn})",
        };
    }

    private function toFloat(mixed $value): ?float
    {
        return $value !== null ? round((float) $value, 2) : null;
    }
}
