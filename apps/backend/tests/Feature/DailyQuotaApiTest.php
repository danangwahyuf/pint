<?php

namespace Tests\Feature;

use App\Models\Location;
use App\Models\Service;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class DailyQuotaApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_service_daily_quota_override_crud_and_snapshot_work(): void
    {
        [$tenant, $location, $admin, $service] = $this->quotaFixture();
        $token = $this->loginToken($admin->email);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->putJson("/api/quotas/services/{$service->id}/weekday/5", [
            'daily_quota' => 20,
            'booking_quota' => 8,
            'onsite_quota' => 12,
        ])
            ->assertOk()
            ->assertJsonPath('data.has_weekday_default', true)
            ->assertJsonPath('data.weekday', 5)
            ->assertJsonPath('data.effective_quota.daily_quota', 20);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->getJson('/api/quotas/services?quota_date=2026-04-10')
            ->assertOk()
            ->assertJsonPath('data.0.service_id', $service->id)
            ->assertJsonPath('data.0.has_weekday_default', true)
            ->assertJsonPath('data.0.effective_source', 'WEEKDAY_DEFAULT')
            ->assertJsonPath('data.0.effective_quota.daily_quota', 20);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->putJson("/api/quotas/services/{$service->id}", [
            'quota_date' => '2026-04-10',
            'daily_quota' => 25,
            'booking_quota' => 10,
            'onsite_quota' => 15,
        ])
            ->assertOk()
            ->assertJsonPath('data.has_override', true)
            ->assertJsonPath('data.effective_source', 'DATE_OVERRIDE')
            ->assertJsonPath('data.effective_quota.daily_quota', 25)
            ->assertJsonPath('data.effective_quota.booking_quota', 10)
            ->assertJsonPath('data.effective_quota.onsite_quota', 15);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->getJson('/api/quotas/services?quota_date=2026-04-10')
            ->assertOk()
            ->assertJsonPath('data.0.service_id', $service->id)
            ->assertJsonPath('data.0.has_override', true)
            ->assertJsonPath('data.0.effective_source', 'DATE_OVERRIDE')
            ->assertJsonPath('data.0.effective_quota.daily_quota', 25);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->getJson('/api/quotas/services/overrides')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.service_id', $service->id)
            ->assertJsonPath('data.0.quota_date', '2026-04-10')
            ->assertJsonPath('data.0.has_override', true);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->deleteJson("/api/quotas/services/{$service->id}?quota_date=2026-04-10")
            ->assertOk()
            ->assertJsonPath('message', 'Service daily quota override deleted.');

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->getJson('/api/quotas/services?quota_date=2026-04-10')
            ->assertOk()
            ->assertJsonPath('data.0.has_weekday_default', true)
            ->assertJsonPath('data.0.has_override', false)
            ->assertJsonPath('data.0.effective_source', 'WEEKDAY_DEFAULT')
            ->assertJsonPath('data.0.effective_quota.daily_quota', 20);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->deleteJson("/api/quotas/services/{$service->id}/weekday/5")
            ->assertOk()
            ->assertJsonPath('message', 'Service weekday quota default deleted.');

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->getJson('/api/quotas/services?quota_date=2026-04-10')
            ->assertOk()
            ->assertJsonPath('data.0.has_weekday_default', false)
            ->assertJsonPath('data.0.effective_source', 'SERVICE_BASE')
            ->assertJsonPath('data.0.effective_quota.daily_quota', 2);
    }

    public function test_booking_and_onsite_intake_are_blocked_when_daily_quota_is_full(): void
    {
        [$tenant, $location, $admin, $service] = $this->quotaFixture();
        $token = $this->loginToken($admin->email);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->putJson("/api/quotas/services/{$service->id}", [
            'quota_date' => '2026-04-10',
            'daily_quota' => 1,
            'booking_quota' => 1,
            'onsite_quota' => 1,
        ])->assertOk();

        $this->withHeaders([
            'X-Tenant-Id' => (string) $tenant->id,
        ])->postJson('/api/bookings', [
            'service_id' => $service->id,
            'channel' => 'WEB',
            'visitor_name' => 'Booking Visitor',
            'visitor_phone' => '08123456789',
            'visitor_email' => 'booking@test.local',
            'booking_date' => '2026-04-10',
            'slot_start_at' => '2026-04-10T09:00:00',
            'slot_end_at' => '2026-04-10T09:30:00',
            'notes' => null,
        ])->assertCreated();

        $this->withHeaders([
            'X-Tenant-Id' => (string) $tenant->id,
        ])->postJson('/api/bookings', [
            'service_id' => $service->id,
            'channel' => 'WEB',
            'visitor_name' => 'Second Booking Visitor',
            'visitor_phone' => '08123456780',
            'visitor_email' => 'booking2@test.local',
            'booking_date' => '2026-04-10',
            'slot_start_at' => '2026-04-10T10:00:00',
            'slot_end_at' => '2026-04-10T10:30:00',
            'notes' => null,
        ])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Booking quota for this service is full.');

        $onsiteService = Service::query()->create([
            'tenant_id' => $tenant->id,
            'location_id' => $location->id,
            'code' => 'ONS',
            'name' => 'Onsite Service',
            'queue_mode' => 'ONSITE',
            'status' => 'ACTIVE',
            'queue_prefix' => 'O',
            'queue_number_padding' => 3,
            'daily_quota' => 5,
            'booking_quota' => 0,
            'onsite_quota' => 5,
            'estimated_service_minutes' => 10,
            'open_time' => '08:00:00',
            'close_time' => '16:00:00',
            'closed_weekdays' => [],
        ]);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->putJson("/api/quotas/services/{$onsiteService->id}", [
            'quota_date' => '2026-04-10',
            'daily_quota' => 1,
            'booking_quota' => 0,
            'onsite_quota' => 1,
        ])->assertOk();

        $this->withHeaders([
            'X-Tenant-Id' => (string) $tenant->id,
        ])->postJson('/api/queue/tickets', [
            'service_id' => $onsiteService->id,
            'channel' => 'KIOSK',
            'queue_date' => '2026-04-10',
            'visitor_name' => 'Onsite Visitor',
        ])->assertCreated();

        $this->withHeaders([
            'X-Tenant-Id' => (string) $tenant->id,
        ])->postJson('/api/queue/tickets', [
            'service_id' => $onsiteService->id,
            'channel' => 'KIOSK',
            'queue_date' => '2026-04-10',
            'visitor_name' => 'Second Onsite Visitor',
        ])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Onsite quota for this service is full.');
    }

    private function quotaFixture(): array
    {
        $tenant = Tenant::query()->create([
            'code' => 'quota-tenant',
            'name' => 'Quota Tenant',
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

        $admin = User::query()->create([
            'tenant_id' => $tenant->id,
            'name' => 'Tenant Admin',
            'email' => 'quota.admin@example.test',
            'password' => Hash::make('password'),
            'role' => 'TENANT_ADMIN',
            'status' => 'ACTIVE',
        ]);

        $service = Service::query()->create([
            'tenant_id' => $tenant->id,
            'location_id' => $location->id,
            'code' => 'BKG',
            'name' => 'Booking Service',
            'queue_mode' => 'BOOKING',
            'status' => 'ACTIVE',
            'queue_prefix' => 'B',
            'queue_number_padding' => 3,
            'daily_quota' => 2,
            'booking_quota' => 2,
            'onsite_quota' => 0,
            'estimated_service_minutes' => 15,
            'open_time' => '08:00:00',
            'close_time' => '16:00:00',
            'closed_weekdays' => [],
        ]);

        return [$tenant, $location, $admin, $service];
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
