<?php

namespace Tests\Feature;

use App\Models\Counter;
use App\Models\Location;
use App\Models\QueueEvent;
use App\Models\QueueTicket;
use App\Models\Service;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class OfficerQueueApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_officer_can_call_start_and_finish_a_waiting_ticket(): void
    {
        [$tenant, $service, $counter, $officer] = $this->officerFixture();
        $token = $this->loginToken($officer->email);
        $queueDate = now()->toDateString();

        $ticket = $this->createWaitingTicket($tenant->id, $service->id, $service->location_id, $queueDate, 'A-001', 1);

        $called = $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->postJson('/api/queue/call-next', [
            'service_id' => $service->id,
            'counter_id' => $counter->id,
            'queue_date' => $queueDate,
        ]);

        $called
            ->assertOk()
            ->assertJsonPath('data.id', $ticket->id)
            ->assertJsonPath('data.status', 'CALLED')
            ->assertJsonPath('data.current_counter_id', $counter->id);

        $started = $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->postJson("/api/queue/tickets/{$ticket->id}/start-service", [
            'counter_id' => $counter->id,
        ]);

        $started
            ->assertOk()
            ->assertJsonPath('data.status', 'SERVING');

        $finished = $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->postJson("/api/queue/tickets/{$ticket->id}/finish-service", [
            'notes' => 'Completed successfully.',
        ]);

        $finished
            ->assertOk()
            ->assertJsonPath('data.status', 'COMPLETED')
            ->assertJsonPath('data.notes', 'Completed successfully.');

        $this->assertDatabaseHas('queue_tickets', [
            'id' => $ticket->id,
            'tenant_id' => $tenant->id,
            'service_id' => $service->id,
            'current_counter_id' => $counter->id,
            'status' => 'COMPLETED',
        ]);

        $this->assertSame(3, QueueEvent::query()->where('queue_ticket_id', $ticket->id)->count());
        $this->assertDatabaseHas('queue_events', [
            'queue_ticket_id' => $ticket->id,
            'event_type' => 'COMPLETED',
            'user_id' => $officer->id,
        ]);
    }

    public function test_officer_can_transfer_and_skip_ticket(): void
    {
        [$tenant, $service, $counter, $officer, $secondaryService, $secondaryCounter] = $this->officerFixture(withSecondaryLane: true);
        $token = $this->loginToken($officer->email);
        $queueDate = now()->toDateString();

        $ticket = $this->createWaitingTicket($tenant->id, $service->id, $service->location_id, $queueDate, 'A-001', 1);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->postJson('/api/queue/call-next', [
            'service_id' => $service->id,
            'counter_id' => $counter->id,
            'queue_date' => $queueDate,
        ])->assertOk();

        $transferred = $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->postJson("/api/queue/tickets/{$ticket->id}/transfer", [
            'to_service_id' => $secondaryService->id,
            'to_counter_id' => $secondaryCounter->id,
            'reason' => 'Need a different service desk.',
        ]);

        $transferred
            ->assertOk()
            ->assertJsonPath('data.status', 'WAITING')
            ->assertJsonPath('data.service_id', $secondaryService->id)
            ->assertJsonPath('data.current_counter_id', $secondaryCounter->id);

        $this->assertDatabaseHas('queue_transfers', [
            'queue_ticket_id' => $ticket->id,
            'from_service_id' => $service->id,
            'to_service_id' => $secondaryService->id,
            'from_counter_id' => $counter->id,
            'to_counter_id' => $secondaryCounter->id,
            'transferred_by_user_id' => $officer->id,
        ]);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->postJson('/api/queue/call-next', [
            'service_id' => $secondaryService->id,
            'counter_id' => $secondaryCounter->id,
            'queue_date' => $queueDate,
        ])->assertOk();

        $skipped = $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->postJson("/api/queue/tickets/{$ticket->id}/skip", [
            'notes' => 'Visitor did not respond.',
        ]);

        $skipped
            ->assertOk()
            ->assertJsonPath('data.status', 'SKIPPED')
            ->assertJsonPath('data.notes', 'Visitor did not respond.');

        $this->assertDatabaseHas('queue_events', [
            'queue_ticket_id' => $ticket->id,
            'event_type' => 'TRANSFERRED',
            'user_id' => $officer->id,
        ]);

        $this->assertDatabaseHas('queue_events', [
            'queue_ticket_id' => $ticket->id,
            'event_type' => 'SKIPPED',
            'user_id' => $officer->id,
        ]);
    }

    private function createWaitingTicket(int $tenantId, int $serviceId, int $locationId, string $queueDate, string $queueCode, int $queueNumber): QueueTicket
    {
        return QueueTicket::query()->create([
            'tenant_id' => $tenantId,
            'location_id' => $locationId,
            'service_id' => $serviceId,
            'queue_code' => $queueCode,
            'queue_number' => $queueNumber,
            'queue_date' => $queueDate,
            'channel' => 'KIOSK',
            'status' => 'WAITING',
            'visitor_name' => 'Walk In Visitor',
            'waiting_at' => now(),
        ]);
    }

    private function officerFixture(bool $withSecondaryLane = false): array
    {
        $tenant = Tenant::query()->create([
            'code' => 'ops-tenant',
            'name' => 'Operations Tenant',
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

        $officer = User::query()->create([
            'tenant_id' => $tenant->id,
            'name' => 'Officer One',
            'email' => 'officer.one@example.test',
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

        $counter = Counter::query()->create([
            'tenant_id' => $tenant->id,
            'location_id' => $location->id,
            'current_user_id' => $officer->id,
            'code' => 'LKT-1',
            'name' => 'Loket 1',
            'status' => 'ACTIVE',
            'is_active_for_calling' => true,
        ]);
        $counter->services()->sync([$service->id]);

        if (! $withSecondaryLane) {
            return [$tenant, $service, $counter, $officer];
        }

        $secondaryService = Service::query()->create([
            'tenant_id' => $tenant->id,
            'location_id' => $location->id,
            'code' => 'CS',
            'name' => 'Customer Support',
            'queue_mode' => 'ONSITE',
            'status' => 'ACTIVE',
            'queue_prefix' => 'C',
            'queue_number_padding' => 3,
            'daily_quota' => 20,
            'booking_quota' => 0,
            'onsite_quota' => 20,
            'estimated_service_minutes' => 12,
        ]);

        $secondaryCounter = Counter::query()->create([
            'tenant_id' => $tenant->id,
            'location_id' => $location->id,
            'current_user_id' => $officer->id,
            'code' => 'LKT-2',
            'name' => 'Loket 2',
            'status' => 'ACTIVE',
            'is_active_for_calling' => true,
        ]);
        $secondaryCounter->services()->sync([$secondaryService->id]);

        return [$tenant, $service, $counter, $officer, $secondaryService, $secondaryCounter];
    }

    public function test_officer_cannot_call_ticket_using_counter_without_service_assignment(): void
    {
        [$tenant, $service, $counter, $officer] = $this->officerFixture();
        $token = $this->loginToken($officer->email);
        $queueDate = now()->toDateString();

        $counter->services()->sync([]);
        $this->createWaitingTicket($tenant->id, $service->id, $service->location_id, $queueDate, 'A-001', 1);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->postJson('/api/queue/call-next', [
            'service_id' => $service->id,
            'counter_id' => $counter->id,
            'queue_date' => $queueDate,
        ])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Counter is not assigned to this service.');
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
