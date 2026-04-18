<?php

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_me_and_logout_flow_works(): void
    {
        $tenant = Tenant::query()->create([
            'code' => 'demo-auth',
            'name' => 'Demo Auth Tenant',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
        ]);

        $user = User::query()->create([
            'tenant_id' => $tenant->id,
            'name' => 'Tenant Admin',
            'email' => 'tenant.admin@example.test',
            'password' => Hash::make('password'),
            'role' => 'TENANT_ADMIN',
            'status' => 'ACTIVE',
        ]);

        $loginResponse = $this->postJson('/api/auth/login', [
            'email' => 'tenant.admin@example.test',
            'password' => 'password',
        ]);

        $loginResponse
            ->assertOk()
            ->assertJsonPath('data.user.id', $user->id)
            ->assertJsonPath('data.user.tenant_id', $tenant->id)
            ->assertJsonPath('data.user.role', 'TENANT_ADMIN');

        $token = $loginResponse->json('data.access_token');

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('data.email', 'tenant.admin@example.test');

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])
            ->postJson('/api/auth/logout')
            ->assertOk()
            ->assertJsonPath('message', 'Logout berhasil.');

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])
            ->getJson('/api/auth/me')
            ->assertStatus(401)
            ->assertJsonPath('message', 'Unauthenticated.');
    }

    public function test_super_admin_route_requires_super_admin_role(): void
    {
        $tenant = Tenant::query()->create([
            'code' => 'demo-role',
            'name' => 'Demo Role Tenant',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
        ]);

        User::query()->create([
            'tenant_id' => $tenant->id,
            'name' => 'Tenant Admin',
            'email' => 'tenant.admin.role@example.test',
            'password' => Hash::make('password'),
            'role' => 'TENANT_ADMIN',
            'status' => 'ACTIVE',
        ]);

        $loginResponse = $this->postJson('/api/auth/login', [
            'email' => 'tenant.admin.role@example.test',
            'password' => 'password',
        ]);

        $token = $loginResponse->json('data.access_token');

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])
            ->getJson('/api/tenants')
            ->assertStatus(403)
            ->assertJsonPath('message', 'Forbidden.');
    }
}
