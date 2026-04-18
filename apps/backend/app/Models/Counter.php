<?php

namespace App\Models;

use App\Models\Concerns\HasAssignedServices;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Counter extends Model
{
    use HasFactory;
    use HasAssignedServices;

    protected $fillable = [
        'tenant_id',
        'location_id',
        'current_user_id',
        'code',
        'name',
        'status',
        'is_active_for_calling',
    ];

    protected function casts(): array
    {
        return [
            'is_active_for_calling' => 'boolean',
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

    public function currentUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'current_user_id');
    }

    public function queueTickets(): HasMany
    {
        return $this->hasMany(QueueTicket::class, 'current_counter_id');
    }
}
