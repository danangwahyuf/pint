<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Reporting\DailyReportRequest;
use App\Http\Requests\Reporting\OfficerReportRequest;
use App\Http\Requests\Reporting\ServiceReportRequest;
use App\Services\ReportingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReportingController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly ReportingService $reportingService,
    ) {
    }

    public function daily(DailyReportRequest $request): JsonResponse
    {
        return $this->success(
            $this->reportingService->getDailyReport($this->tenantId($request), $request->validated()),
            'Daily report retrieved.'
        );
    }

    public function byService(ServiceReportRequest $request): JsonResponse
    {
        return $this->success(
            $this->reportingService->getServiceReport($this->tenantId($request), $request->validated()),
            'Service report retrieved.'
        );
    }

    public function byOfficer(OfficerReportRequest $request): JsonResponse
    {
        return $this->success(
            $this->reportingService->getOfficerReport($this->tenantId($request), $request->validated()),
            'Officer report retrieved.'
        );
    }

    private function tenantId(Request $request): int
    {
        return (int) $request->attributes->get('tenant_id');
    }
}
