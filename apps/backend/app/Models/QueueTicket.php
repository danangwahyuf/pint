<?php

namespace App\Models;

use App\Domain\Queue\QueueChannel;
use App\Domain\Queue\QueueStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class QueueTicket extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'location_id',
        'service_id',
        'booking_id',
        'current_counter_id',
        'created_by_user_id',
        'queue_code',
        'queue_number',
        'queue_date',
        'channel',
        'status',
        'visitor_name',
        'visitor_phone',
        'booked_at',
        'checked_in_at',
        'waiting_at',
        'called_at',
        'serving_started_at',
        'completed_at',
        'skipped_at',
        'cancelled_at',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'queue_date' => 'date',
            'channel' => QueueChannel::class,
            'status' => QueueStatus::class,
            'booked_at' => 'datetime',
            'checked_in_at' => 'datetime',
            'waiting_at' => 'datetime',
            'called_at' => 'datetime',
            'serving_started_at' => 'datetime',
            'completed_at' => 'datetime',
            'skipped_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    public function currentCounter(): BelongsTo
    {
        return $this->belongsTo(Counter::class, 'current_counter_id');
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }

    public function events(): HasMany
    {
        return $this->hasMany(QueueEvent::class);
    }

    public function transfers(): HasMany
    {
        return $this->hasMany(QueueTransfer::class);
    }
}
