<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Tenant\StoreTenantRequest;
use App\Http\Requests\Tenant\UpdateTenantRequest;
use App\Http\Resources\TenantResource;
use App\Models\Tenant;
use Illuminate\Http\JsonResponse;

class TenantController extends Controller
{
    use ApiResponse;

    public function index(): JsonResponse
    {
        $tenants = Tenant::query()->orderBy('name')->get();

        return $this->success(TenantResource::collection($tenants), 'Tenants retrieved.');
    }

    public function show(int $tenantId): JsonResponse
    {
        return $this->success(new TenantResource($this->findTenant($tenantId)), 'Tenant retrieved.');
    }

    public function store(StoreTenantRequest $request): JsonResponse
    {
        $tenant = Tenant::query()->create([
            ...$request->validated(),
            'settings' => [],
        ]);

        return $this->success(new TenantResource($tenant), 'Tenant created.', 201);
    }

    public function update(UpdateTenantRequest $request, int $tenantId): JsonResponse
    {
        $tenant = $this->findTenant($tenantId);
        $tenant->fill($request->validated());
        $tenant->save();

        return $this->success(new TenantResource($tenant->fresh()), 'Tenant updated.');
    }

    public function destroy(int $tenantId): JsonResponse
    {
        $tenant = $this->findTenant($tenantId);
        $tenant->delete();

        return $this->success(null, 'Tenant deleted.');
    }

    private function findTenant(int $tenantId): Tenant
    {
        return Tenant::query()->findOrFail($tenantId);
    }
}
