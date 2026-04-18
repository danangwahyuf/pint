<?php

namespace App\Providers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Broadcast::resolveAuthenticatedUserUsing(function (Request $request) {
            $tenantId = $request->header('X-Tenant-Id');
            $userId = $request->header('X-User-Id');

            if (! is_numeric($tenantId) || ! is_numeric($userId)) {
                return null;
            }

            return User::query()
                ->where('tenant_id', (int) $tenantId)
                ->whereKey((int) $userId)
                ->first();
        });
    }
}
