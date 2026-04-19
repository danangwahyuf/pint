<?php

namespace App\Providers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Cache\RateLimiting\Limit;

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
        RateLimiter::for('public-booking-read', function (Request $request) {
            return Limit::perMinute(120)->by($this->publicRequestKey($request));
        });

        RateLimiter::for('public-booking-write', function (Request $request) {
            return Limit::perMinute(20)->by($this->publicRequestKey($request));
        });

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

    private function publicRequestKey(Request $request): string
    {
        $tenantKey = $request->attributes->get('tenant_id')
            ?? strtoupper((string) $request->header('X-Tenant-Code', ''))
            ?? (string) $request->header('X-Tenant-Id', '');

        return implode('|', [
            $tenantKey !== '' ? (string) $tenantKey : 'unknown-tenant',
            $request->ip() ?? 'unknown-ip',
        ]);
    }
}
