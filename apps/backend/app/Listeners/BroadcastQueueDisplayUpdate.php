<?php

namespace App\Listeners;

use App\Domain\Queue\QueueEventType;
use App\Events\QueueDisplayUpdated;
use App\Events\QueueTicketChanged;
use App\Models\QueueEvent;
use App\Models\QueueTicket;

class BroadcastQueueDisplayUpdate
{
    public function handle(QueueTicketChanged $event): void
    {
        QueueEvent::query()->create([
            'tenant_id' => $event->tenantId,
            'queue_ticket_id' => $event->queueTicketId,
            'counter_id' => $event->counterId,
            'user_id' => $event->userId,
            'event_type' => $event->eventType->value,
            'from_status' => $event->fromStatus?->value,
            'to_status' => $event->toStatus?->value,
            'occurred_at' => $event->occurredAt,
            'notes' => $event->notes,
            'metadata' => $event->metadata,
        ]);

        if (! $this->shouldBroadcast($event)) {
            return;
        }

        $ticket = QueueTicket::query()
            ->with(['service', 'currentCounter', 'booking'])
            ->where('tenant_id', $event->tenantId)
            ->whereKey($event->queueTicketId)
            ->first();

        if (! $ticket) {
            return;
        }

        event(new QueueDisplayUpdated(
            tenantId: $ticket->tenant_id,
            locationId: $ticket->location_id,
            serviceId: $ticket->service_id,
            payload: [
                'event_type' => $event->eventType->value,
                'queue_ticket' => [
                    'id' => $ticket->id,
                    'queue_code' => $ticket->queue_code,
                    'queue_number' => $ticket->queue_number,
                    'queue_date' => $ticket->queue_date?->toDateString(),
                    'status' => $ticket->status?->value ?? $ticket->status,
                    'channel' => $ticket->channel?->value ?? $ticket->channel,
                    'visitor_name' => $ticket->visitor_name,
                    'service' => [
                        'id' => $ticket->service?->id,
                        'name' => $ticket->service?->name,
                        'code' => $ticket->service?->code,
                    ],
                    'counter' => [
                        'id' => $ticket->currentCounter?->id,
                        'name' => $ticket->currentCounter?->name,
                        'code' => $ticket->currentCounter?->code,
                    ],
                    'booking_id' => $ticket->booking_id,
                    'called_at' => $ticket->called_at?->toIso8601String(),
                    'serving_started_at' => $ticket->serving_started_at?->toIso8601String(),
                    'completed_at' => $ticket->completed_at?->toIso8601String(),
                    'skipped_at' => $ticket->skipped_at?->toIso8601String(),
                ],
                'from_status' => $event->fromStatus?->value,
                'to_status' => $event->toStatus?->value,
                'occurred_at' => $event->occurredAt->toIso8601String(),
                'notes' => $event->notes,
                'metadata' => $event->metadata,
            ],
        ));
    }

    private function shouldBroadcast(QueueTicketChanged $event): bool
    {
        if (in_array($event->eventType, [QueueEventType::CALLED, QueueEventType::TRANSFERRED], true)) {
            return true;
        }

        return $event->fromStatus?->value !== $event->toStatus?->value;
    }
}
