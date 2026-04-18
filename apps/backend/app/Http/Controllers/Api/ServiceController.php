<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Service\StoreServiceRequest;
use App\Http\Requests\Service\UpdateServiceRequest;
use App\Http\Resources\ServiceResource;
use App\Models\Service;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ServiceController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $services = Service::query()
            ->where('tenant_id', $this->tenantId($request))
            ->when($request->integer('location_id'), fn ($query, $locationId) => $query->where('location_id', $locationId))
            ->orderBy('name')
            ->get();

        return $this->success(ServiceResource::collection($services), 'Services retrieved.');
    }

    public function show(Request $request, int $serviceId): JsonResponse
    {
        $service = $this->findService($request, $serviceId);

        return $this->success(new ServiceResource($service), 'Service retrieved.');
    }

    public function store(StoreServiceRequest $request): JsonResponse
    {
        $service = Service::query()->create([
            ...$request->validated(),
            'tenant_id' => $this->tenantId($request),
        ]);

        return $this->success(new ServiceResource($service), 'Service created.', 201);
    }

    public function update(UpdateServiceRequest $request, int $serviceId): JsonResponse
    {
        $service = $this->findService($request, $serviceId);
        $service->fill($request->validated());
        $service->save();

        return $this->success(new ServiceResource($service->fresh()), 'Service updated.');
    }

    public function destroy(Request $request, int $serviceId): JsonResponse
    {
        $service = $this->findService($request, $serviceId);
        $service->delete();

        return $this->success(null, 'Service deleted.');
    }

    private function tenantId(Request $request): int
    {
        return (int) $request->attributes->get('tenant_id');
    }

    private function findService(Request $request, int $serviceId): Service
    {
        return Service::query()
            ->where('tenant_id', $this->tenantId($request))
            ->findOrFail($serviceId);
    }
}
