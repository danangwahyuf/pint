<?php

namespace App\Models;

use App\Domain\Queue\QueueEventType;
use App\Domain\Queue\QueueStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class QueueEvent extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'queue_ticket_id',
        'counter_id',
        'user_id',
        'event_type',
        'from_status',
        'to_status',
        'occurred_at',
        'notes',
        'metadata',
    ];

    protected function casts(): array
    {
        return [
            'event_type' => QueueEventType::class,
            'from_status' => QueueStatus::class,
            'to_status' => QueueStatus::class,
            'occurred_at' => 'datetime',
            'metadata' => 'array',
        ];
    }

    public function queueTicket(): BelongsTo
    {
        return $this->belongsTo(QueueTicket::class);
    }
}
