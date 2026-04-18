<?php

namespace App\Http\Middleware;

use App\Models\Tenant;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RequireTenantContext
{
    public function handle(Request $request, Closure $next): Response
    {
        $tenantId = $this->resolveTenantId($request);

        if (! is_numeric($tenantId)) {
            return response()->json([
                'message' => 'Tenant context is required.',
            ], 400);
        }

        $request->attributes->set('tenant_id', (int) $tenantId);

        if (! $request->attributes->has('actor_user_id')) {
            $request->attributes->set('actor_user_id', $this->resolveActorUserId($request));
        }

        return $next($request);
    }

    private function resolveActorUserId(Request $request): ?int
    {
        $userId = $request->header('X-User-Id');

        return is_numeric($userId) ? (int) $userId : null;
    }

    private function resolveTenantId(Request $request): ?int
    {
        $tenantId = $request->attributes->get('tenant_id');
        if (is_numeric($tenantId)) {
            return (int) $tenantId;
        }

        $tenantCode = $request->header('X-Tenant-Code');
        if (is_string($tenantCode) && trim($tenantCode) !== '') {
            return Tenant::query()
                ->whereRaw('UPPER(code) = ?', [strtoupper(trim($tenantCode))])
                ->value('id');
        }

        $tenantId = $request->header('X-Tenant-Id');
        return is_numeric($tenantId) ? (int) $tenantId : null;
    }
}
