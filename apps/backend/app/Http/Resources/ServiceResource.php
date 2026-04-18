<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ServiceResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'tenant_id' => $this->tenant_id,
            'location_id' => $this->location_id,
            'code' => $this->code,
            'name' => $this->name,
            'queue_mode' => $this->queue_mode?->value ?? $this->queue_mode,
            'status' => $this->status,
            'queue_prefix' => $this->queue_prefix,
            'queue_number_padding' => $this->queue_number_padding,
            'daily_quota' => $this->daily_quota,
            'booking_quota' => $this->booking_quota,
            'onsite_quota' => $this->onsite_quota,
            'estimated_service_minutes' => $this->estimated_service_minutes,
            'open_time' => $this->open_time,
            'close_time' => $this->close_time,
            'closed_weekdays' => $this->closed_weekdays ?? [],
            'weekly_schedule' => $this->weekly_schedule,
            'booking_fields' => $this->booking_fields,
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
