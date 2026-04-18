<?php

namespace App\Models\Concerns;

use App\Models\Service;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

trait HasAssignedServices
{
    public function services(): BelongsToMany
    {
        return $this->belongsToMany(Service::class, 'counter_service')
            ->withTimestamps()
            ->orderBy('name');
    }
}
