<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserLookupResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $users = User::query()
            ->where('tenant_id', (int) $request->attributes->get('tenant_id'))
            ->when($request->query('role'), fn ($query, $role) => $query->where('role', strtoupper((string) $role)))
            ->when($request->boolean('active_only', false), fn ($query) => $query->where('status', 'ACTIVE'))
            ->orderBy('name')
            ->get();

        return $this->success(UserLookupResource::collection($users), 'Users retrieved.');
    }
}