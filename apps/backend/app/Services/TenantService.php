<?php

namespace App\Services;

use App\Models\Tenant;
use Illuminate\Database\Eloquent\Collection;

class TenantService extends BaseService
{
    public function getActiveTenants(): Collection
    {
        return Tenant::query()
            ->where('status', 'ACTIVE')
            ->orderBy('name')
            ->get();
    }
}
