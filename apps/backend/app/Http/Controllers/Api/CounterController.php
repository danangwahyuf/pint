<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Counter\StoreCounterRequest;
use App\Http\Requests\Counter\UpdateCounterRequest;
use App\Http\Resources\CounterResource;
use App\Models\Counter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;

class CounterController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $counters = Counter::query()
            ->with('services:id,location_id,code,name,status')
            ->where('tenant_id', $this->tenantId($request))
            ->when($request->integer('location_id'), fn ($query, $locationId) => $query->where('location_id', $locationId))
            ->orderBy('name')
            ->get();

        return $this->success(CounterResource::collection($counters), 'Counters retrieved.');
    }

    public function show(Request $request, int $counterId): JsonResponse
    {
        $counter = $this->findCounter($request, $counterId)->load('services:id,location_id,code,name,status');

        return $this->success(new CounterResource($counter), 'Counter retrieved.');
    }

    public function store(StoreCounterRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $counter = Counter::query()->create([
            ...Arr::except($validated, ['service_ids']),
            'tenant_id' => $this->tenantId($request),
        ]);
        $counter->services()->sync($validated['service_ids']);

        return $this->success(new CounterResource($counter->load('services:id,location_id,code,name,status')), 'Counter created.', 201);
    }

    public function update(UpdateCounterRequest $request, int $counterId): JsonResponse
    {
        $counter = $this->findCounter($request, $counterId);
        $validated = $request->validated();

        $counter->fill(Arr::except($validated, ['service_ids']));
        $counter->save();
        $counter->services()->sync($validated['service_ids']);

        return $this->success(new CounterResource($counter->fresh()->load('services:id,location_id,code,name,status')), 'Counter updated.');
    }

    public function destroy(Request $request, int $counterId): JsonResponse
    {
        $counter = $this->findCounter($request, $counterId);
        $counter->delete();

        return $this->success(null, 'Counter deleted.');
    }

    private function tenantId(Request $request): int
    {
        return (int) $request->attributes->get('tenant_id');
    }

    private function findCounter(Request $request, int $counterId): Counter
    {
        return Counter::query()
            ->where('tenant_id', $this->tenantId($request))
            ->findOrFail($counterId);
    }
}
