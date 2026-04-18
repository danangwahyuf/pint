<?php

namespace App\Events;

use App\Domain\Queue\QueueEventType;
use App\Domain\Queue\QueueStatus;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Carbon;

class QueueTicketChanged
{
    use Dispatchable, SerializesModels;

    public function __construct(
        public readonly int $tenantId,
        public readonly int $queueTicketId,
        public readonly QueueEventType $eventType,
        public readonly ?QueueStatus $fromStatus,
        public readonly ?QueueStatus $toStatus,
        public readonly ?int $counterId,
        public readonly ?int $userId,
        public readonly Carbon $occurredAt,
        public readonly ?string $notes = null,
        public readonly ?array $metadata = null,
    ) {
    }
}
