<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ServiceWeekdayQuota extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'service_id',
        'weekday',
        'daily_quota',
        'booking_quota',
        'onsite_quota',
    ];

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }
}
