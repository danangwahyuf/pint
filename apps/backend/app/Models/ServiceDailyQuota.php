<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ServiceDailyQuota extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'service_id',
        'quota_date',
        'daily_quota',
        'booking_quota',
        'onsite_quota',
    ];

    protected function casts(): array
    {
        return [
            'quota_date' => 'date',
        ];
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }
}
