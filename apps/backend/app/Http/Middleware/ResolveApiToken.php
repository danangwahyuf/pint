<?php

namespace App\Http\Middleware;

use App\Models\ApiAccessToken;
use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ResolveApiToken
{
    public function handle(Request $request, Closure $next): Response
    {
        $tokenValue = $this->extractBearerToken($request);

        if ($tokenValue === null) {
            return $next($request);
        }

        $token = ApiAccessToken::query()
            ->with('user.tenant')
            ->where('token_hash', hash('sha256', $tokenValue))
            ->first();

        if (! $token || ($token->expires_at && $token->expires_at->isPast())) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated.',
            ], 401);
        }

        $user = $token->user;
        if (! $user || $user->status !== 'ACTIVE') {
            return response()->json([
                'success' => false,
                'message' => 'Authenticated user is inactive.',
            ], 403);
        }

        $token->forceFill(['last_used_at' => now()])->save();
        $request->attributes->set('auth_token', $token);
        $request->attributes->set('auth_user', $user);
        $request->attributes->set('tenant_id', (int) $token->tenant_id);
        $request->attributes->set('actor_user_id', (int) $token->user_id);
        $request->setUserResolver(fn (): User => $user);

        return $next($request);
    }

    private function extractBearerToken(Request $request): ?string
    {
        $header = $request->header('Authorization');
        if (! is_string($header) || ! str_starts_with($header, 'Bearer ')) {
            return null;
        }

        $token = trim(substr($header, 7));
        return $token !== '' ? $token : null;
    }
}

