<?php

namespace App\Services;

use App\Exceptions\BusinessRuleException;
use App\Models\Booking;
use App\Models\QueueTicket;
use App\Models\Service;
use App\Models\ServiceDailyQuota;
use App\Models\ServiceWeekdayQuota;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Collection;

class DailyQuotaService extends BaseService
{
    public function listForDate(int $tenantId, string $quotaDate, array $filters = []): Collection
    {
        $resolvedDate = CarbonImmutable::parse($quotaDate);
        $normalizedDate = $resolvedDate->toDateString();
        $normalizedFilters = $this->normalizeAvailabilityFilters($filters);
        $cacheKey = $this->availabilityCacheKey(
            $tenantId,
            $normalizedDate,
            $normalizedFilters,
            $this->availabilityGlobalVersion($tenantId),
            $this->availabilityDateVersion($tenantId, $normalizedDate),
        );

        return Cache::remember($cacheKey, now()->addSeconds(30), function () use ($tenantId, $normalizedDate, $normalizedFilters) {
            return $this->buildAvailabilitySnapshot($tenantId, $normalizedDate, $normalizedFilters);
        });
    }

    public function invalidateAvailabilityCache(int $tenantId): void
    {
        $this->bumpCacheVersion($this->availabilityGlobalVersionKey($tenantId));
    }

    public function invalidateAvailabilityCacheForDate(int $tenantId, string $quotaDate): void
    {
        $this->bumpCacheVersion($this->availabilityDateVersionKey($tenantId, CarbonImmutable::parse($quotaDate)->toDateString()));
    }

    private function buildAvailabilitySnapshot(int $tenantId, string $quotaDate, array $filters): Collection
    {
        $weekday = CarbonImmutable::parse($quotaDate)->dayOfWeek;
        $services = Service::query()
            ->where('tenant_id', $tenantId)
            ->where('status', 'ACTIVE')
            ->when($filters['location_id'], fn ($query, $locationId) => $query->where('location_id', $locationId))
            ->when($filters['service_id'], fn ($query, $serviceId) => $query->whereKey($serviceId))
            ->orderBy('name')
            ->get();

        if ($services->isEmpty()) {
            return collect();
        }

        $serviceIds = $services->pluck('id');

        $overrides = ServiceDailyQuota::query()
            ->where('tenant_id', $tenantId)
            ->whereDate('quota_date', $quotaDate)
            ->whereIn('service_id', $serviceIds)
            ->get()
            ->keyBy('service_id');

        $weekdayDefaults = ServiceWeekdayQuota::query()
            ->where('tenant_id', $tenantId)
            ->where('weekday', $weekday)
            ->whereIn('service_id', $serviceIds)
            ->get()
            ->keyBy('service_id');

        $bookingCounts = Booking::query()
            ->select('service_id', DB::raw('COUNT(*) as aggregate'))
            ->where('tenant_id', $tenantId)
            ->whereIn('service_id', $serviceIds)
            ->whereDate('booking_date', $quotaDate)
            ->whereNotIn('status', ['CANCELLED'])
            ->groupBy('service_id')
            ->pluck('aggregate', 'service_id');

        $onsiteCounts = QueueTicket::query()
            ->select('service_id', DB::raw('COUNT(*) as aggregate'))
            ->where('tenant_id', $tenantId)
            ->whereIn('service_id', $serviceIds)
            ->whereDate('queue_date', $quotaDate)
            ->whereNull('booking_id')
            ->whereNotIn('status', ['CANCELLED'])
            ->groupBy('service_id')
            ->pluck('aggregate', 'service_id');

        return $services->map(function (Service $service) use ($tenantId, $quotaDate, $overrides, $weekdayDefaults, $bookingCounts, $onsiteCounts) {
            return $this->buildQuotaSnapshot(
                $tenantId,
                $service,
                $quotaDate,
                $overrides->get($service->id),
                $weekdayDefaults->get($service->id),
                (int) ($bookingCounts[$service->id] ?? 0),
                (int) ($onsiteCounts[$service->id] ?? 0),
            );
        });
    }

    public function listOverrides(int $tenantId, array $filters = []): Collection
    {
        $overrideRows = ServiceDailyQuota::query()
            ->where('tenant_id', $tenantId)
            ->when($filters['location_id'] ?? null, function ($query, $locationId) {
                $query->whereHas('service', fn ($serviceQuery) => $serviceQuery->where('location_id', $locationId));
            })
            ->when($filters['quota_date'] ?? null, fn ($query, $quotaDate) => $query->whereDate('quota_date', $quotaDate))
            ->with('service')
            ->orderByDesc('quota_date')
            ->orderBy('service_id')
            ->get();

        if ($overrideRows->isEmpty()) {
            return collect();
        }

        $quotaDates = $overrideRows->pluck('quota_date')->map->toDateString()->unique()->values();
        $serviceIds = $overrideRows
            ->pluck('service_id')
            ->filter()
            ->unique()
            ->values();

        $bookingCounts = Booking::query()
            ->select('service_id', DB::raw('DATE(booking_date) as quota_date'), DB::raw('COUNT(*) as aggregate'))
            ->where('tenant_id', $tenantId)
            ->whereIn('service_id', $serviceIds)
            ->whereIn('booking_date', $quotaDates)
            ->whereNotIn('status', ['CANCELLED'])
            ->groupBy('service_id', DB::raw('DATE(booking_date)'))
            ->get()
            ->keyBy(fn ($row) => $row->service_id.'|'.$row->quota_date);

        $onsiteCounts = QueueTicket::query()
            ->select('service_id', DB::raw('DATE(queue_date) as quota_date'), DB::raw('COUNT(*) as aggregate'))
            ->where('tenant_id', $tenantId)
            ->whereIn('service_id', $serviceIds)
            ->whereIn('queue_date', $quotaDates)
            ->whereNull('booking_id')
            ->whereNotIn('status', ['CANCELLED'])
            ->groupBy('service_id', DB::raw('DATE(queue_date)'))
            ->get()
            ->keyBy(fn ($row) => $row->service_id.'|'.$row->quota_date);

        return $overrideRows
            ->filter(fn (ServiceDailyQuota $override) => $override->service !== null)
            ->map(function (ServiceDailyQuota $override) use ($tenantId, $bookingCounts, $onsiteCounts) {
                $quotaDate = $override->quota_date->toDateString();
                $countKey = $override->service_id.'|'.$quotaDate;

                return $this->buildQuotaSnapshot(
                    $tenantId,
                    $override->service,
                    $quotaDate,
                    $override,
                    null,
                    (int) ($bookingCounts->get($countKey)->aggregate ?? 0),
                    (int) ($onsiteCounts->get($countKey)->aggregate ?? 0),
                );
            })
            ->values();
    }

    public function upsertOverride(int $tenantId, int $serviceId, string $quotaDate, array $payload): array
    {
        $service = $this->findActiveService($tenantId, $serviceId);

        $override = ServiceDailyQuota::query()->updateOrCreate(
            [
                'tenant_id' => $tenantId,
                'service_id' => $service->id,
                'quota_date' => $quotaDate,
            ],
            [
                'daily_quota' => $payload['daily_quota'] ?? null,
                'booking_quota' => $payload['booking_quota'] ?? null,
                'onsite_quota' => $payload['onsite_quota'] ?? null,
            ]
        );

        $this->invalidateAvailabilityCacheForDate($tenantId, $quotaDate);

        return $this->buildQuotaSnapshot($tenantId, $service, $quotaDate, $override);
    }

    public function upsertWeekdayDefault(int $tenantId, int $serviceId, int $weekday, array $payload): array
    {
        $service = $this->findActiveService($tenantId, $serviceId);
        $normalizedWeekday = $this->normalizeWeekday($weekday);

        $weekdayDefault = ServiceWeekdayQuota::query()->updateOrCreate(
            [
                'tenant_id' => $tenantId,
                'service_id' => $service->id,
                'weekday' => $normalizedWeekday,
            ],
            [
                'daily_quota' => $payload['daily_quota'] ?? null,
                'booking_quota' => $payload['booking_quota'] ?? null,
                'onsite_quota' => $payload['onsite_quota'] ?? null,
            ]
        );

        $sampleDate = CarbonImmutable::now()
            ->startOfWeek(CarbonInterface::SUNDAY)
            ->addDays($normalizedWeekday)
            ->toDateString();

        $this->invalidateAvailabilityCache($tenantId);

        return $this->buildQuotaSnapshot($tenantId, $service, $sampleDate, null, $weekdayDefault);
    }

    public function deleteOverride(int $tenantId, int $serviceId, string $quotaDate): void
    {
        ServiceDailyQuota::query()
            ->where('tenant_id', $tenantId)
            ->where('service_id', $serviceId)
            ->whereDate('quota_date', $quotaDate)
            ->delete();

        $this->invalidateAvailabilityCacheForDate($tenantId, $quotaDate);
    }

    public function deleteWeekdayDefault(int $tenantId, int $serviceId, int $weekday): void
    {
        ServiceWeekdayQuota::query()
            ->where('tenant_id', $tenantId)
            ->where('service_id', $serviceId)
            ->where('weekday', $this->normalizeWeekday($weekday))
            ->delete();

        $this->invalidateAvailabilityCache($tenantId);
    }

    public function ensureBookingCapacity(int $tenantId, Service $service, string $quotaDate): void
    {
        $snapshot = $this->buildQuotaSnapshot($tenantId, $service, $quotaDate);

        if ($snapshot['effective_booking_quota'] > 0 && $snapshot['booking_used'] >= $snapshot['effective_booking_quota']) {
            throw new BusinessRuleException('Booking quota for this service is full.', 422);
        }

        if ($snapshot['effective_daily_quota'] > 0 && $snapshot['daily_used'] >= $snapshot['effective_daily_quota']) {
            throw new BusinessRuleException('Daily quota for this service is full.', 422);
        }
    }

    public function ensureOnsiteCapacity(int $tenantId, Service $service, string $quotaDate): void
    {
        $snapshot = $this->buildQuotaSnapshot($tenantId, $service, $quotaDate);

        if ($snapshot['effective_onsite_quota'] > 0 && $snapshot['onsite_used'] >= $snapshot['effective_onsite_quota']) {
            throw new BusinessRuleException('Onsite quota for this service is full.', 422);
        }

        if ($snapshot['effective_daily_quota'] > 0 && $snapshot['daily_used'] >= $snapshot['effective_daily_quota']) {
            throw new BusinessRuleException('Daily quota for this service is full.', 422);
        }
    }

    private function buildQuotaSnapshot(
        int $tenantId,
        Service $service,
        string $quotaDate,
        ?ServiceDailyQuota $override = null,
        ?ServiceWeekdayQuota $weekdayDefault = null,
        ?int $bookingUsed = null,
        ?int $onsiteUsed = null,
    ): array
    {
        $resolvedDate = CarbonImmutable::parse($quotaDate);
        $weekday = $resolvedDate->dayOfWeek;
        $override ??= ServiceDailyQuota::query()
            ->where('tenant_id', $tenantId)
            ->where('service_id', $service->id)
            ->whereDate('quota_date', $quotaDate)
            ->first();

        $weekdayDefault ??= ServiceWeekdayQuota::query()
            ->where('tenant_id', $tenantId)
            ->where('service_id', $service->id)
            ->where('weekday', $weekday)
            ->first();

        $bookingUsed ??= Booking::query()
            ->where('tenant_id', $tenantId)
            ->where('service_id', $service->id)
            ->whereDate('booking_date', $quotaDate)
            ->whereNotIn('status', ['CANCELLED'])
            ->count();

        $onsiteUsed ??= QueueTicket::query()
            ->where('tenant_id', $tenantId)
            ->where('service_id', $service->id)
            ->whereDate('queue_date', $quotaDate)
            ->whereNull('booking_id')
            ->whereNotIn('status', ['CANCELLED'])
            ->count();

        $dailyUsed = $bookingUsed + $onsiteUsed;
        $effectiveDailyQuota = $override?->daily_quota ?? $weekdayDefault?->daily_quota ?? $service->daily_quota ?? 0;
        $effectiveBookingQuota = $override?->booking_quota ?? $weekdayDefault?->booking_quota ?? $service->booking_quota ?? 0;
        $effectiveOnsiteQuota = $override?->onsite_quota ?? $weekdayDefault?->onsite_quota ?? $service->onsite_quota ?? 0;
        $effectiveSource = match (true) {
            $override !== null => 'DATE_OVERRIDE',
            $weekdayDefault !== null => 'WEEKDAY_DEFAULT',
            default => 'SERVICE_BASE',
        };

        return [
            'service_id' => $service->id,
            'service_code' => $service->code,
            'service_name' => $service->name,
            'location_id' => $service->location_id,
            'queue_mode' => $service->queue_mode?->value ?? $service->queue_mode,
            'estimated_service_minutes' => $service->estimated_service_minutes,
            'open_time' => $service->open_time,
            'close_time' => $service->close_time,
            'closed_weekdays' => $service->closed_weekdays ?? [],
            'weekly_schedule' => $service->weekly_schedule,
            'booking_fields' => $service->booking_fields,
            'quota_date' => $resolvedDate->toDateString(),
            'weekday' => $weekday,
            'weekday_label' => $this->weekdayLabel($weekday),
            'base_daily_quota' => $service->daily_quota ?? 0,
            'base_booking_quota' => $service->booking_quota ?? 0,
            'base_onsite_quota' => $service->onsite_quota ?? 0,
            'weekday_default_id' => $weekdayDefault?->id,
            'weekday_default_daily_quota' => $weekdayDefault?->daily_quota,
            'weekday_default_booking_quota' => $weekdayDefault?->booking_quota,
            'weekday_default_onsite_quota' => $weekdayDefault?->onsite_quota,
            'override_id' => $override?->id,
            'override_daily_quota' => $override?->daily_quota,
            'override_booking_quota' => $override?->booking_quota,
            'override_onsite_quota' => $override?->onsite_quota,
            'effective_daily_quota' => $effectiveDailyQuota,
            'effective_booking_quota' => $effectiveBookingQuota,
            'effective_onsite_quota' => $effectiveOnsiteQuota,
            'daily_used' => $dailyUsed,
            'booking_used' => $bookingUsed,
            'onsite_used' => $onsiteUsed,
            'daily_remaining' => $effectiveDailyQuota > 0 ? max(0, $effectiveDailyQuota - $dailyUsed) : null,
            'booking_remaining' => $effectiveBookingQuota > 0 ? max(0, $effectiveBookingQuota - $bookingUsed) : null,
            'onsite_remaining' => $effectiveOnsiteQuota > 0 ? max(0, $effectiveOnsiteQuota - $onsiteUsed) : null,
            'effective_source' => $effectiveSource,
            'has_weekday_default' => $weekdayDefault !== null,
            'has_override' => $override !== null,
        ];
    }

    private function findActiveService(int $tenantId, int $serviceId): Service
    {
        $service = Service::query()
            ->where('tenant_id', $tenantId)
            ->whereKey($serviceId)
            ->first();

        if (! $service) {
            throw new BusinessRuleException('Service not found.', 404);
        }

        return $service;
    }

    private function normalizeWeekday(int $weekday): int
    {
        if ($weekday < 0 || $weekday > 6) {
            throw new BusinessRuleException('Weekday must be between 0 and 6.', 422);
        }

        return $weekday;
    }

    private function weekdayLabel(int $weekday): string
    {
        return match ($weekday) {
            0 => 'Minggu',
            1 => 'Senin',
            2 => 'Selasa',
            3 => 'Rabu',
            4 => 'Kamis',
            5 => 'Jumat',
            6 => 'Sabtu',
            default => (string) $weekday,
        };
    }

    private function normalizeAvailabilityFilters(array $filters): array
    {
        return [
            'location_id' => isset($filters['location_id']) ? (int) $filters['location_id'] : null,
            'service_id' => isset($filters['service_id']) ? (int) $filters['service_id'] : null,
        ];
    }

    private function availabilityCacheKey(int $tenantId, string $quotaDate, array $filters, int $globalVersion, int $dateVersion): string
    {
        return sprintf(
            'daily-quotas:%d:%s:g%d:d%d:%s',
            $tenantId,
            $quotaDate,
            $globalVersion,
            $dateVersion,
            md5(json_encode($filters, JSON_THROW_ON_ERROR)),
        );
    }

    private function availabilityGlobalVersion(int $tenantId): int
    {
        return (int) Cache::get($this->availabilityGlobalVersionKey($tenantId), 1);
    }

    private function availabilityDateVersion(int $tenantId, string $quotaDate): int
    {
        return (int) Cache::get($this->availabilityDateVersionKey($tenantId, $quotaDate), 1);
    }

    private function availabilityGlobalVersionKey(int $tenantId): string
    {
        return "daily-quotas:{$tenantId}:global-version";
    }

    private function availabilityDateVersionKey(int $tenantId, string $quotaDate): string
    {
        return "daily-quotas:{$tenantId}:{$quotaDate}:date-version";
    }

    private function bumpCacheVersion(string $key): void
    {
        if (! Cache::has($key)) {
            Cache::forever($key, 2);

            return;
        }

        Cache::increment($key);
    }
}
