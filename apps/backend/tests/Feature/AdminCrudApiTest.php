<?php

namespace Tests\Feature;

use App\Models\Counter;
use App\Models\Location;
use App\Models\Service;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AdminCrudApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_service_crud_endpoints_work_with_tenant_scope(): void
    {
        [$tenant, $location, $user] = $this->tenantFixture();
        $token = $this->loginToken($user->email);

        $createResponse = $this->withHeaders($this->tenantHeaders($tenant, $token))->postJson('/api/services', [
            'location_id' => $location->id,
            'code' => 'adm',
            'name' => 'Administrasi',
            'queue_mode' => 'hybrid',
            'status' => 'active',
            'queue_prefix' => 'a',
            'queue_number_padding' => 3,
            'daily_quota' => 100,
            'booking_quota' => 60,
            'onsite_quota' => 40,
            'estimated_service_minutes' => 12,
            'weekly_schedule' => $this->weeklySchedule([
                0 => ['is_open' => false],
            ]),
        ]);

        $createResponse
            ->assertCreated()
            ->assertJsonPath('data.code', 'ADM')
            ->assertJsonPath('data.queue_mode', 'HYBRID')
            ->assertJsonPath('data.status', 'ACTIVE');

        $serviceId = $createResponse->json('data.id');

        $this->withHeaders($this->tenantHeaders($tenant, $token))
            ->getJson("/api/services/{$serviceId}")
            ->assertOk()
            ->assertJsonPath('data.id', $serviceId);

        $this->withHeaders($this->tenantHeaders($tenant, $token))
            ->putJson("/api/services/{$serviceId}", [
                'location_id' => $location->id,
                'code' => 'adm',
                'name' => 'Administrasi Update',
                'queue_mode' => 'onsite',
                'status' => 'inactive',
                'queue_prefix' => 'z',
                'queue_number_padding' => 4,
                'daily_quota' => 80,
                'booking_quota' => 0,
                'onsite_quota' => 80,
                'estimated_service_minutes' => 15,
                'weekly_schedule' => $this->weeklySchedule([
                    6 => ['is_open' => false],
                    0 => ['open_time' => '09:00', 'close_time' => '15:00'],
                    1 => ['open_time' => '09:00', 'close_time' => '15:00'],
                    2 => ['open_time' => '09:00', 'close_time' => '15:00'],
                    3 => ['open_time' => '09:00', 'close_time' => '15:00'],
                    4 => ['open_time' => '09:00', 'close_time' => '15:00'],
                    5 => ['open_time' => '09:00', 'close_time' => '15:00'],
                ]),
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Administrasi Update')
            ->assertJsonPath('data.queue_mode', 'ONSITE')
            ->assertJsonPath('data.status', 'INACTIVE');

        $this->assertDatabaseHas('services', [
            'id' => $serviceId,
            'tenant_id' => $tenant->id,
            'name' => 'Administrasi Update',
            'status' => 'INACTIVE',
        ]);

        $this->withHeaders($this->tenantHeaders($tenant, $token))
            ->deleteJson("/api/services/{$serviceId}")
            ->assertOk()
            ->assertJsonPath('message', 'Service deleted.');

        $this->assertDatabaseMissing('services', [
            'id' => $serviceId,
        ]);
    }

    public function test_counter_crud_endpoints_work_with_tenant_scope(): void
    {
        [$tenant, $location, $user] = $this->tenantFixture();
        $token = $this->loginToken($user->email);
        $service = Service::query()->create([
            'tenant_id' => $tenant->id,
            'location_id' => $location->id,
            'code' => 'ADM',
            'name' => 'Administrasi',
            'queue_mode' => 'HYBRID',
            'status' => 'ACTIVE',
            'queue_prefix' => 'A',
            'queue_number_padding' => 3,
            'daily_quota' => 100,
            'booking_quota' => 50,
            'onsite_quota' => 50,
            'estimated_service_minutes' => 10,
        ]);

        $createResponse = $this->withHeaders($this->tenantHeaders($tenant, $token))->postJson('/api/counters', [
            'location_id' => $location->id,
            'current_user_id' => $user->id,
            'code' => 'lkt-1',
            'name' => 'Loket 1',
            'status' => 'active',
            'is_active_for_calling' => true,
            'service_ids' => [$service->id],
        ]);

        $createResponse
            ->assertCreated()
            ->assertJsonPath('data.code', 'LKT-1')
            ->assertJsonPath('data.status', 'ACTIVE')
            ->assertJsonPath('data.is_active_for_calling', true)
            ->assertJsonPath('data.service_ids.0', $service->id);

        $counterId = $createResponse->json('data.id');

        $this->withHeaders($this->tenantHeaders($tenant, $token))
            ->getJson("/api/counters/{$counterId}")
            ->assertOk()
            ->assertJsonPath('data.id', $counterId);

        $this->withHeaders($this->tenantHeaders($tenant, $token))
            ->putJson("/api/counters/{$counterId}", [
                'location_id' => $location->id,
                'current_user_id' => null,
                'code' => 'lkt-1',
                'name' => 'Loket 1 Update',
                'status' => 'inactive',
                'is_active_for_calling' => false,
                'service_ids' => [$service->id],
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Loket 1 Update')
            ->assertJsonPath('data.status', 'INACTIVE')
            ->assertJsonPath('data.is_active_for_calling', false)
            ->assertJsonPath('data.service_ids.0', $service->id);

        $this->assertDatabaseHas('counters', [
            'id' => $counterId,
            'tenant_id' => $tenant->id,
            'name' => 'Loket 1 Update',
            'status' => 'INACTIVE',
            'is_active_for_calling' => false,
        ]);

        $this->assertDatabaseHas('counter_service', [
            'counter_id' => $counterId,
            'service_id' => $service->id,
        ]);

        $this->withHeaders($this->tenantHeaders($tenant, $token))
            ->deleteJson("/api/counters/{$counterId}")
            ->assertOk()
            ->assertJsonPath('message', 'Counter deleted.');

        $this->assertDatabaseMissing('counters', [
            'id' => $counterId,
        ]);
    }

    public function test_service_create_requires_location_from_same_tenant(): void
    {
        [$tenant, , $user] = $this->tenantFixture();
        $token = $this->loginToken($user->email);
        $otherTenant = Tenant::query()->create([
            'code' => 'other-tenant',
            'name' => 'Other Tenant',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
        ]);
        $otherLocation = Location::query()->create([
            'tenant_id' => $otherTenant->id,
            'code' => 'OTHER-LOC',
            'name' => 'Other Location',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
        ]);

        $this->withHeaders($this->tenantHeaders($tenant, $token))
            ->postJson('/api/services', [
                'location_id' => $otherLocation->id,
                'code' => 'ADM',
                'name' => 'Administrasi',
                'queue_mode' => 'HYBRID',
                'status' => 'ACTIVE',
                'queue_prefix' => 'A',
                'queue_number_padding' => 3,
                'daily_quota' => 10,
                'booking_quota' => 5,
                'onsite_quota' => 5,
                'estimated_service_minutes' => 10,
                'weekly_schedule' => $this->weeklySchedule([
                    0 => ['is_open' => false],
                ]),
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['location_id']);
    }

    private function tenantFixture(): array
    {
        $tenant = Tenant::query()->create([
            'code' => 'demo-tenant',
            'name' => 'Demo Tenant',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
        ]);

        $location = Location::query()->create([
            'tenant_id' => $tenant->id,
            'code' => 'MAIN',
            'name' => 'Main Hall',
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

        return [$tenant, $location, $user];
    }

    private function tenantHeaders(Tenant $tenant, string $token): array
    {
        return [
            'X-Tenant-Id' => (string) $tenant->id,
            'Authorization' => 'Bearer '.$token,
        ];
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

    private function weeklySchedule(array $overrides = []): array
    {
        $labels = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

        return collect(range(0, 6))
            ->map(function (int $weekday) use ($labels, $overrides): array {
                $override = $overrides[$weekday] ?? [];

                return [
                    'weekday' => $weekday,
                    'label' => $labels[$weekday],
                    'is_open' => $override['is_open'] ?? true,
                    'open_time' => $override['open_time'] ?? '08:00',
                    'close_time' => $override['close_time'] ?? '16:00',
                ];
            })
            ->all();
    }
}
