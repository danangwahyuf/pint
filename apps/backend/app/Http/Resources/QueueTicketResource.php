<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class QueueTicketResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'tenant_id' => $this->tenant_id,
            'location_id' => $this->location_id,
            'service_id' => $this->service_id,
            'booking_id' => $this->booking_id,
            'current_counter_id' => $this->current_counter_id,
            'queue_code' => $this->queue_code,
            'queue_number' => $this->queue_number,
            'queue_date' => $this->queue_date?->toDateString(),
            'channel' => $this->channel?->value ?? $this->channel,
            'status' => $this->status?->value ?? $this->status,
            'visitor_name' => $this->visitor_name,
            'visitor_phone' => $this->visitor_phone,
            'service' => $this->whenLoaded('service', fn () => [
                'id' => $this->service?->id,
                'code' => $this->service?->code,
                'name' => $this->service?->name,
            ]),
            'counter' => $this->whenLoaded('currentCounter', fn () => [
                'id' => $this->currentCounter?->id,
                'code' => $this->currentCounter?->code,
                'name' => $this->currentCounter?->name,
            ]),
            'booked_at' => $this->booked_at?->toIso8601String(),
            'checked_in_at' => $this->checked_in_at?->toIso8601String(),
            'waiting_at' => $this->waiting_at?->toIso8601String(),
            'called_at' => $this->called_at?->toIso8601String(),
            'serving_started_at' => $this->serving_started_at?->toIso8601String(),
            'completed_at' => $this->completed_at?->toIso8601String(),
            'skipped_at' => $this->skipped_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'notes' => $this->notes,
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}