<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BookingResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'tenant_id' => $this->tenant_id,
            'location_id' => $this->location_id,
            'service_id' => $this->service_id,
            'booking_code' => $this->booking_code,
            'visitor_name' => $this->visitor_name,
            'visitor_phone' => $this->visitor_phone,
            'visitor_email' => $this->visitor_email,
            'booking_date' => $this->booking_date?->toDateString(),
            'slot_start_at' => $this->slot_start_at?->toIso8601String(),
            'slot_end_at' => $this->slot_end_at?->toIso8601String(),
            'status' => $this->status,
            'checked_in_at' => $this->checked_in_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'notes' => $this->notes,
            'service' => $this->whenLoaded('service', fn () => [
                'id' => $this->service?->id,
                'code' => $this->service?->code,
                'name' => $this->service?->name,
            ]),
            'location' => $this->whenLoaded('location', fn () => [
                'id' => $this->location?->id,
                'code' => $this->location?->code,
                'name' => $this->location?->name,
            ]),
            'queue_ticket' => new QueueTicketResource($this->whenLoaded('queueTicket')),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}