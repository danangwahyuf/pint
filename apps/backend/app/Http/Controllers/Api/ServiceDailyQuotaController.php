<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Quota\UpsertServiceDailyQuotaRequest;
use App\Http\Requests\Quota\UpsertServiceWeekdayQuotaRequest;
use App\Http\Resources\ServiceDailyQuotaResource;
use App\Services\DailyQuotaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ServiceDailyQuotaController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly DailyQuotaService $dailyQuotaService,
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $quotaDate = (string) $request->query('quota_date', now()->toDateString());

        $rows = $this->dailyQuotaService->listForDate($this->tenantId($request), $quotaDate, [
            'location_id' => $request->integer('location_id') ?: null,
            'service_id' => $request->integer('service_id') ?: null,
        ]);

        return $this->success(ServiceDailyQuotaResource::collection($rows), 'Service daily quotas retrieved.');
    }

    public function overrides(Request $request): JsonResponse
    {
        $rows = $this->dailyQuotaService->listOverrides($this->tenantId($request), [
            'location_id' => $request->integer('location_id') ?: null,
            'quota_date' => $request->query('quota_date') ?: null,
        ]);

        return $this->success(ServiceDailyQuotaResource::collection($rows), 'Service daily quota overrides retrieved.');
    }

    public function upsert(UpsertServiceDailyQuotaRequest $request, int $serviceId): JsonResponse
    {
        $payload = $request->validated();
        $row = $this->dailyQuotaService->upsertOverride(
            $this->tenantId($request),
            $serviceId,
            $payload['quota_date'],
            $payload,
        );

        return $this->success(new ServiceDailyQuotaResource($row), 'Service daily quota override saved.');
    }

    public function destroy(Request $request, int $serviceId): JsonResponse
    {
        $quotaDate = (string) $request->query('quota_date', now()->toDateString());
        $this->dailyQuotaService->deleteOverride($this->tenantId($request), $serviceId, $quotaDate);

        return $this->success(null, 'Service daily quota override deleted.');
    }

    public function upsertWeekdayDefault(UpsertServiceWeekdayQuotaRequest $request, int $serviceId, int $weekday): JsonResponse
    {
        $row = $this->dailyQuotaService->upsertWeekdayDefault(
            $this->tenantId($request),
            $serviceId,
            $weekday,
            $request->validated(),
        );

        return $this->success(new ServiceDailyQuotaResource($row), 'Service weekday quota default saved.');
    }

    public function destroyWeekdayDefault(Request $request, int $serviceId, int $weekday): JsonResponse
    {
        $this->dailyQuotaService->deleteWeekdayDefault($this->tenantId($request), $serviceId, $weekday);

        return $this->success(null, 'Service weekday quota default deleted.');
    }

    private function tenantId(Request $request): int
    {
        return (int) $request->attributes->get('tenant_id');
    }
}
