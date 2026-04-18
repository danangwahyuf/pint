<?php

namespace Tests\Feature;

use App\Models\Counter;
use App\Models\Location;
use App\Models\QueueEvent;
use App\Models\QueueTicket;
use App\Models\QueueTransfer;
use App\Models\Service;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ReportingApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_daily_service_and_officer_reports_return_expected_metrics(): void
    {
        [$tenant, $location, $admin, $officer, $service, $otherService, $counter] = $this->reportingFixture();
        $token = $this->loginToken($admin->email);

        $ticketOne = QueueTicket::query()->create([
            'tenant_id' => $tenant->id,
            'location_id' => $location->id,
            'service_id' => $service->id,
            'current_counter_id' => $counter->id,
            'queue_code' => 'A-001',
            'queue_number' => 1,
            'queue_date' => '2026-04-10',
            'channel' => 'KIOSK',
            'status' => 'COMPLETED',
            'visitor_name' => 'Visitor One',
            'waiting_at' => '2026-04-10 09:00:00',
            'called_at' => '2026-04-10 09:04:00',
            'serving_started_at' => '2026-04-10 09:05:00',
            'completed_at' => '2026-04-10 09:15:00',
        ]);

        $ticketTwo = QueueTicket::query()->create([
            'tenant_id' => $tenant->id,
            'location_id' => $location->id,
            'service_id' => $service->id,
            'current_counter_id' => $counter->id,
            'queue_code' => 'A-002',
            'queue_number' => 2,
            'queue_date' => '2026-04-10',
            'channel' => 'KIOSK',
            'status' => 'SKIPPED',
            'visitor_name' => 'Visitor Two',
            'waiting_at' => '2026-04-10 09:10:00',
            'called_at' => '2026-04-10 09:13:00',
            'serving_started_at' => '2026-04-10 09:14:00',
            'skipped_at' => '2026-04-10 09:16:00',
        ]);

        QueueEvent::query()->create([
            'tenant_id' => $tenant->id,
            'queue_ticket_id' => $ticketOne->id,
            'counter_id' => $counter->id,
            'user_id' => $officer->id,
            'event_type' => 'SERVING_STARTED',
            'from_status' => 'CALLED',
            'to_status' => 'SERVING',
            'occurred_at' => '2026-04-10 09:05:00',
        ]);

        QueueEvent::query()->create([
            'tenant_id' => $tenant->id,
            'queue_ticket_id' => $ticketTwo->id,
            'counter_id' => $counter->id,
            'user_id' => $officer->id,
            'event_type' => 'SERVING_STARTED',
            'from_status' => 'CALLED',
            'to_status' => 'SERVING',
            'occurred_at' => '2026-04-10 09:14:00',
        ]);

        QueueEvent::query()->create([
            'tenant_id' => $tenant->id,
            'queue_ticket_id' => $ticketTwo->id,
            'counter_id' => $counter->id,
            'user_id' => $officer->id,
            'event_type' => 'SKIPPED',
            'from_status' => 'SERVING',
            'to_status' => 'SKIPPED',
            'occurred_at' => '2026-04-10 09:16:00',
        ]);

        QueueTransfer::query()->create([
            'tenant_id' => $tenant->id,
            'queue_ticket_id' => $ticketTwo->id,
            'from_service_id' => $service->id,
            'to_service_id' => $otherService->id,
            'from_counter_id' => $counter->id,
            'to_counter_id' => null,
            'transferred_by_user_id' => $officer->id,
            'reason' => 'Escalation',
            'transferred_at' => '2026-04-10 09:17:00',
        ]);

        $daily = $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->getJson('/api/reports/daily?date=2026-04-10');

        $daily
            ->assertOk()
            ->assertJsonPath('data.summary.total_visitors', 2)
            ->assertJsonPath('data.summary.total_skipped', 1)
            ->assertJsonPath('data.summary.total_transfers', 1)
            ->assertJsonPath('data.officer_performance.0.user_id', $officer->id)
            ->assertJsonPath('data.officer_performance.0.total_started', 2)
            ->assertJsonPath('data.officer_performance.0.total_completed', 1)
            ->assertJsonPath('data.officer_performance.0.skip_count', 1)
            ->assertJsonPath('data.officer_performance.0.transfer_count', 1);

        $serviceReport = $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->getJson('/api/reports/services?date_from=2026-04-10&date_to=2026-04-10');

        $serviceReport
            ->assertOk()
            ->assertJsonPath('data.0.service_id', $service->id)
            ->assertJsonPath('data.0.total_visitors', 2)
            ->assertJsonPath('data.0.total_skipped', 1)
            ->assertJsonPath('data.0.transfer_out_count', 1);

        $officerReport = $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->getJson('/api/reports/officers?date_from=2026-04-10&date_to=2026-04-10');

        $officerReport
            ->assertOk()
            ->assertJsonPath('data.0.user_id', $officer->id)
            ->assertJsonPath('data.0.total_started', 2)
            ->assertJsonPath('data.0.total_completed', 1)
            ->assertJsonPath('data.0.skip_count', 1)
            ->assertJsonPath('data.0.transfer_count', 1);
    }

    private function reportingFixture(): array
    {
        $tenant = Tenant::query()->create([
            'code' => 'report-tenant',
            'name' => 'Reporting Tenant',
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
            'email' => 'reports.admin@example.test',
            'password' => Hash::make('password'),
            'role' => 'TENANT_ADMIN',
            'status' => 'ACTIVE',
        ]);

        $officer = User::query()->create([
            'tenant_id' => $tenant->id,
            'name' => 'Officer One',
            'email' => 'reports.officer@example.test',
            'password' => Hash::make('password'),
            'role' => 'COUNTER_OFFICER',
            'status' => 'ACTIVE',
        ]);

        $service = Service::query()->create([
            'tenant_id' => $tenant->id,
            'location_id' => $location->id,
            'code' => 'ADM',
            'name' => 'Administration',
            'queue_mode' => 'HYBRID',
            'status' => 'ACTIVE',
            'queue_prefix' => 'A',
            'queue_number_padding' => 3,
            'daily_quota' => 20,
            'booking_quota' => 10,
            'onsite_quota' => 10,
            'estimated_service_minutes' => 10,
        ]);

        $otherService = Service::query()->create([
            'tenant_id' => $tenant->id,
            'location_id' => $location->id,
            'code' => 'ESC',
            'name' => 'Escalation Desk',
            'queue_mode' => 'ONSITE',
            'status' => 'ACTIVE',
            'queue_prefix' => 'E',
            'queue_number_padding' => 3,
            'daily_quota' => 20,
            'booking_quota' => 0,
            'onsite_quota' => 20,
            'estimated_service_minutes' => 15,
        ]);

        $counter = Counter::query()->create([
            'tenant_id' => $tenant->id,
            'location_id' => $location->id,
            'current_user_id' => $officer->id,
            'code' => 'LKT-1',
            'name' => 'Loket 1',
            'status' => 'ACTIVE',
            'is_active_for_calling' => true,
        ]);

        return [$tenant, $location, $admin, $officer, $service, $otherService, $counter];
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
