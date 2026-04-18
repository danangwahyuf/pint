<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class QueueDisplayUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public readonly int $tenantId,
        public readonly int $locationId,
        public readonly int $serviceId,
        public readonly array $payload,
    ) {
    }

    public function broadcastOn(): array
    {
        return [
            new PrivateChannel("tenants.{$this->tenantId}.displays"),
            new PrivateChannel("tenants.{$this->tenantId}.locations.{$this->locationId}.displays"),
            new PrivateChannel("tenants.{$this->tenantId}.services.{$this->serviceId}.displays"),
        ];
    }

    public function broadcastAs(): string
    {
        return 'queue.display.updated';
    }

    public function broadcastWith(): array
    {
        return $this->payload;
    }
}
