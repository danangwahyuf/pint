<?php

use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('tenants.{tenantId}.displays', function (User $user, int $tenantId) {
    return (int) $user->tenant_id === $tenantId || $user->role === 'SUPER_ADMIN';
});

Broadcast::channel('tenants.{tenantId}.locations.{locationId}.displays', function (User $user, int $tenantId) {
    return (int) $user->tenant_id === $tenantId || $user->role === 'SUPER_ADMIN';
});

Broadcast::channel('tenants.{tenantId}.services.{serviceId}.displays', function (User $user, int $tenantId) {
    return (int) $user->tenant_id === $tenantId || $user->role === 'SUPER_ADMIN';
});
