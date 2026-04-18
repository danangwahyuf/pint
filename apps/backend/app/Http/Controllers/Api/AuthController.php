<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Resources\AuthUserResource;
use App\Models\ApiAccessToken;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    use ApiResponse;

    public function login(LoginRequest $request): JsonResponse
    {
        $user = User::query()
            ->with('tenant:id,code,name,status')
            ->where('email', $request->validated('email'))
            ->first();

        if (! $user || ! Hash::check($request->validated('password'), $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Email atau password tidak valid.',
            ], 422);
        }

        if ($user->status !== 'ACTIVE') {
            return response()->json([
                'success' => false,
                'message' => 'User tidak aktif.',
            ], 403);
        }

        if (! $user->tenant || $user->tenant->status !== 'ACTIVE') {
            return response()->json([
                'success' => false,
                'message' => 'Tenant user tidak aktif.',
            ], 403);
        }

        $plainTextToken = Str::random(64);
        $token = ApiAccessToken::query()->create([
            'tenant_id' => $user->tenant_id,
            'user_id' => $user->id,
            'name' => 'web',
            'token_hash' => hash('sha256', $plainTextToken),
        ]);

        $user->forceFill(['last_login_at' => now()])->save();

        return $this->success([
            'access_token' => $plainTextToken,
            'token_type' => 'Bearer',
            'user' => new AuthUserResource($user->fresh('tenant')),
            'meta' => [
                'token_id' => $token->id,
            ],
        ], 'Login berhasil.');
    }

    public function me(Request $request): JsonResponse
    {
        $user = $this->resolveAuthenticatedUser($request);

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated.',
            ], 401);
        }

        return $this->success(new AuthUserResource($user->loadMissing('tenant:id,code,name,status')), 'Authenticated user retrieved.');
    }

    public function logout(Request $request): JsonResponse
    {
        $token = $request->attributes->get('auth_token');

        if ($token instanceof ApiAccessToken) {
            $token->delete();
        }

        return $this->success(null, 'Logout berhasil.');
    }

    private function resolveAuthenticatedUser(Request $request): ?User
    {
        $user = $request->attributes->get('auth_user');
        return $user instanceof User ? $user : null;
    }
}
