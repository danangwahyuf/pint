<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CounterResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'tenant_id' => $this->tenant_id,
            'location_id' => $this->location_id,
            'current_user_id' => $this->current_user_id,
            'code' => $this->code,
            'name' => $this->name,
            'status' => $this->status,
            'is_active_for_calling' => $this->is_active_for_calling,
            'service_ids' => $this->whenLoaded('services', fn () => $this->services->pluck('id')->values()->all(), []),
            'services' => $this->whenLoaded('services', fn () => $this->services->map(fn ($service) => [
                'id' => $service->id,
                'location_id' => $service->location_id,
                'code' => $service->code,
                'name' => $service->name,
                'status' => $service->status,
            ])->values()->all(), []),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
