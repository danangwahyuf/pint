<?php

namespace Tests\Feature;

use App\Models\Location;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AdminMasterDataApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_tenant_admin_can_crud_locations_and_list_with_tenant_scope(): void
    {
        [$tenant, $admin] = $this->tenantAdminFixture();
        $token = $this->loginToken($admin->email);

        $created = $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->postJson('/api/locations', [
            'code' => 'main',
            'name' => 'Main Hall',
            'status' => 'active',
            'timezone' => 'Asia/Jakarta',
            'address' => 'Jl. Utama 1',
            'contact_phone' => '021000001',
        ]);

        $created
            ->assertCreated()
            ->assertJsonPath('data.code', 'MAIN')
            ->assertJsonPath('data.status', 'ACTIVE');

        $locationId = (int) $created->json('data.id');

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->getJson('/api/locations')
            ->assertOk()
            ->assertJsonPath('data.0.id', $locationId);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->putJson("/api/locations/{$locationId}", [
            'code' => 'main',
            'name' => 'Main Hall Updated',
            'status' => 'inactive',
            'timezone' => 'Asia/Jakarta',
            'address' => 'Jl. Utama 2',
            'contact_phone' => '021000002',
        ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Main Hall Updated')
            ->assertJsonPath('data.status', 'INACTIVE');

        $this->assertDatabaseHas('locations', [
            'id' => $locationId,
            'tenant_id' => $tenant->id,
            'name' => 'Main Hall Updated',
            'status' => 'INACTIVE',
        ]);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->deleteJson("/api/locations/{$locationId}")
            ->assertOk()
            ->assertJsonPath('message', 'Location deleted.');

        $this->assertDatabaseMissing('locations', [
            'id' => $locationId,
        ]);
    }

    public function test_tenant_admin_can_crud_services_and_counters_using_authenticated_context(): void
    {
        [$tenant, $admin] = $this->tenantAdminFixture();
        $token = $this->loginToken($admin->email);

        $location = Location::query()->create([
            'tenant_id' => $tenant->id,
            'code' => 'MAIN',
            'name' => 'Main Hall',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
        ]);

        $service = $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->postJson('/api/services', [
            'location_id' => $location->id,
            'code' => 'adm',
            'name' => 'Administration',
            'queue_mode' => 'hybrid',
            'status' => 'active',
            'queue_prefix' => 'a',
            'queue_number_padding' => 3,
            'daily_quota' => 100,
            'booking_quota' => 60,
            'onsite_quota' => 40,
            'estimated_service_minutes' => 10,
            'weekly_schedule' => $this->weeklySchedule([
                0 => ['is_open' => false],
                6 => ['is_open' => false],
            ]),
        ]);

        $service
            ->assertCreated()
            ->assertJsonPath('data.code', 'ADM')
            ->assertJsonPath('data.queue_mode', 'HYBRID')
            ->assertJsonPath('data.weekly_schedule.0.is_open', false)
            ->assertJsonPath('data.weekly_schedule.1.is_open', true)
            ->assertJsonPath('data.weekly_schedule.6.is_open', false);

        $serviceId = (int) $service->json('data.id');

        $counter = $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->postJson('/api/counters', [
            'location_id' => $location->id,
            'current_user_id' => $admin->id,
            'code' => 'lkt-1',
            'name' => 'Loket 1',
            'status' => 'active',
            'is_active_for_calling' => true,
            'service_ids' => [$serviceId],
        ]);

        $counter
            ->assertCreated()
            ->assertJsonPath('data.code', 'LKT-1')
            ->assertJsonPath('data.status', 'ACTIVE')
            ->assertJsonPath('data.service_ids.0', $serviceId);

        $counterId = (int) $counter->json('data.id');

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->getJson('/api/services?location_id='.$location->id)
            ->assertOk()
            ->assertJsonPath('data.0.id', $serviceId);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->getJson('/api/counters?location_id='.$location->id)
            ->assertOk()
            ->assertJsonPath('data.0.id', $counterId);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->putJson("/api/services/{$serviceId}", [
            'location_id' => $location->id,
            'code' => 'adm',
            'name' => 'Administration Updated',
            'queue_mode' => 'onsite',
            'status' => 'inactive',
            'queue_prefix' => 'z',
            'queue_number_padding' => 4,
            'daily_quota' => 80,
            'booking_quota' => 0,
            'onsite_quota' => 80,
            'estimated_service_minutes' => 12,
            'weekly_schedule' => $this->weeklySchedule([
                0 => ['is_open' => false],
                1 => ['open_time' => '09:00', 'close_time' => '15:00'],
                2 => ['open_time' => '09:00', 'close_time' => '15:00'],
                3 => ['open_time' => '09:00', 'close_time' => '15:00'],
                4 => ['open_time' => '09:00', 'close_time' => '15:00'],
                5 => ['open_time' => '09:00', 'close_time' => '15:00'],
                6 => ['open_time' => '09:00', 'close_time' => '15:00'],
            ]),
        ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Administration Updated')
            ->assertJsonPath('data.queue_mode', 'ONSITE')
            ->assertJsonPath('data.status', 'INACTIVE')
            ->assertJsonPath('data.weekly_schedule.0.is_open', false)
            ->assertJsonPath('data.weekly_schedule.1.open_time', '09:00')
            ->assertJsonPath('data.weekly_schedule.1.close_time', '15:00');

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->putJson("/api/counters/{$counterId}", [
            'location_id' => $location->id,
            'current_user_id' => null,
            'code' => 'lkt-1',
            'name' => 'Loket 1 Updated',
            'status' => 'inactive',
            'is_active_for_calling' => false,
            'service_ids' => [$serviceId],
        ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Loket 1 Updated')
            ->assertJsonPath('data.status', 'INACTIVE')
            ->assertJsonPath('data.is_active_for_calling', false)
            ->assertJsonPath('data.service_ids.0', $serviceId);

        $this->assertDatabaseHas('services', [
            'id' => $serviceId,
            'tenant_id' => $tenant->id,
            'name' => 'Administration Updated',
            'status' => 'INACTIVE',
            'open_time' => '09:00',
            'close_time' => '15:00',
        ]);

        $this->assertDatabaseHas('counters', [
            'id' => $counterId,
            'tenant_id' => $tenant->id,
            'name' => 'Loket 1 Updated',
            'status' => 'INACTIVE',
        ]);
    }

    private function tenantAdminFixture(): array
    {
        $tenant = Tenant::query()->create([
            'code' => 'master-data-tenant',
            'name' => 'Master Data Tenant',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
        ]);

        $admin = User::query()->create([
            'tenant_id' => $tenant->id,
            'name' => 'Tenant Admin',
            'email' => 'master.admin@example.test',
            'password' => Hash::make('password'),
            'role' => 'TENANT_ADMIN',
            'status' => 'ACTIVE',
        ]);

        return [$tenant, $admin];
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
