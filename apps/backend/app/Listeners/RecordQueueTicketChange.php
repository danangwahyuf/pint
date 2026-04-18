<?php

namespace App\Listeners;

use App\Events\QueueTicketChanged;
use App\Models\QueueEvent;

class RecordQueueTicketChange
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
    }
}
