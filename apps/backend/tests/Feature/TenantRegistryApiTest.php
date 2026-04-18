<?php

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class TenantRegistryApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_can_crud_tenants(): void
    {
        [$hostTenant, $superAdmin] = $this->superAdminFixture();
        $token = $this->loginToken($superAdmin->email);

        $created = $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->postJson('/api/tenants', [
            'code' => 'city-1',
            'name' => 'City One Service Center',
            'status' => 'active',
            'timezone' => 'Asia/Jakarta',
            'contact_email' => 'admin@city-one.test',
            'contact_phone' => '021123456',
        ]);

        $created
            ->assertCreated()
            ->assertJsonPath('data.code', 'CITY-1')
            ->assertJsonPath('data.status', 'ACTIVE');

        $tenantId = (int) $created->json('data.id');

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->getJson('/api/tenants')
            ->assertOk()
            ->assertJsonPath('data.0.id', $tenantId);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->getJson("/api/tenants/{$tenantId}")
            ->assertOk()
            ->assertJsonPath('data.id', $tenantId);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->putJson("/api/tenants/{$tenantId}", [
            'code' => 'city-1',
            'name' => 'City One Updated',
            'status' => 'inactive',
            'timezone' => 'Asia/Jakarta',
            'contact_email' => 'updated@city-one.test',
            'contact_phone' => '021654321',
        ])
            ->assertOk()
            ->assertJsonPath('data.name', 'City One Updated')
            ->assertJsonPath('data.status', 'INACTIVE');

        $this->assertDatabaseHas('tenants', [
            'id' => $tenantId,
            'name' => 'City One Updated',
            'status' => 'INACTIVE',
        ]);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->deleteJson("/api/tenants/{$tenantId}")
            ->assertOk()
            ->assertJsonPath('message', 'Tenant deleted.');

        $this->assertDatabaseMissing('tenants', [
            'id' => $tenantId,
        ]);
    }

    public function test_tenant_admin_cannot_access_tenant_registry(): void
    {
        $tenant = Tenant::query()->create([
            'code' => 'tenant-admin-home',
            'name' => 'Tenant Admin Home',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
        ]);

        $tenantAdmin = User::query()->create([
            'tenant_id' => $tenant->id,
            'name' => 'Tenant Admin',
            'email' => 'tenant.registry.blocked@example.test',
            'password' => Hash::make('password'),
            'role' => 'TENANT_ADMIN',
            'status' => 'ACTIVE',
        ]);

        $token = $this->loginToken($tenantAdmin->email);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->getJson('/api/tenants')
            ->assertStatus(403)
            ->assertJsonPath('message', 'Forbidden.');
    }

    private function superAdminFixture(): array
    {
        $tenant = Tenant::query()->create([
            'code' => 'super-admin-home',
            'name' => 'Super Admin Home',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
        ]);

        $superAdmin = User::query()->create([
            'tenant_id' => $tenant->id,
            'name' => 'Super Admin',
            'email' => 'super.admin@example.test',
            'password' => Hash::make('password'),
            'role' => 'SUPER_ADMIN',
            'status' => 'ACTIVE',
        ]);

        return [$tenant, $superAdmin];
    }

    private function loginToken(string $email): string
    {
        $response = $this->postJson('/api/auth/login', [
            'email' => $email,
            'password' => 'password',
        ]);

        $response->assertOk();

        return $response->json('data.access_token');
    }
}
