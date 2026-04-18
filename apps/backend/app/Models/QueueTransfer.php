<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class QueueTransfer extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'queue_ticket_id',
        'from_service_id',
        'to_service_id',
        'from_counter_id',
        'to_counter_id',
        'transferred_by_user_id',
        'reason',
        'transferred_at',
    ];

    protected function casts(): array
    {
        return [
            'transferred_at' => 'datetime',
        ];
    }

    public function queueTicket(): BelongsTo
    {
        return $this->belongsTo(QueueTicket::class);
    }
}
