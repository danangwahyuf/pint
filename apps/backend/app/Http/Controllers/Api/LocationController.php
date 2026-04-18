<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Location\StoreLocationRequest;
use App\Http\Requests\Location\UpdateLocationRequest;
use App\Http\Resources\LocationResource;
use App\Models\Location;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LocationController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $locations = Location::query()
            ->where('tenant_id', $this->tenantId($request))
            ->orderBy('name')
            ->get();

        return $this->success(LocationResource::collection($locations), 'Locations retrieved.');
    }

    public function show(Request $request, int $locationId): JsonResponse
    {
        return $this->success(new LocationResource($this->findLocation($request, $locationId)), 'Location retrieved.');
    }

    public function store(StoreLocationRequest $request): JsonResponse
    {
        $location = Location::query()->create([
            ...$request->validated(),
            'tenant_id' => $this->tenantId($request),
        ]);

        return $this->success(new LocationResource($location), 'Location created.', 201);
    }

    public function update(UpdateLocationRequest $request, int $locationId): JsonResponse
    {
        $location = $this->findLocation($request, $locationId);
        $location->fill($request->validated());
        $location->save();

        return $this->success(new LocationResource($location->fresh()), 'Location updated.');
    }

    public function destroy(Request $request, int $locationId): JsonResponse
    {
        $location = $this->findLocation($request, $locationId);
        $location->delete();

        return $this->success(null, 'Location deleted.');
    }

    private function tenantId(Request $request): int
    {
        return (int) $request->attributes->get('tenant_id');
    }

    private function findLocation(Request $request, int $locationId): Location
    {
        return Location::query()
            ->where('tenant_id', $this->tenantId($request))
            ->findOrFail($locationId);
    }
}