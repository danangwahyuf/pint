<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Location;
use App\Models\QueueTicket;
use App\Models\Service;
use App\Models\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicBookingApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_booking_lookup_and_check_in_flow_work_for_booking_service(): void
    {
        [$tenant, $service] = $this->bookingFixture('BOOKING');

        $created = $this->withHeaders([
            'X-Tenant-Id' => (string) $tenant->id,
        ])->postJson('/api/bookings', [
            'service_id' => $service->id,
            'channel' => 'WEB',
            'visitor_name' => 'Public Visitor',
            'visitor_phone' => '08123456789',
            'visitor_email' => 'public@example.test',
            'booking_date' => '2026-04-10',
            'slot_start_at' => '2026-04-10T09:00:00',
            'slot_end_at' => '2026-04-10T09:30:00',
            'notes' => 'Morning slot',
        ]);

        $created
            ->assertCreated()
            ->assertJsonPath('data.status', 'BOOKED')
            ->assertJsonPath('data.service_id', $service->id);

        $bookingId = (int) $created->json('data.id');
        $bookingCode = (string) $created->json('data.booking_code');

        $lookup = $this->withHeaders([
            'X-Tenant-Id' => (string) $tenant->id,
        ])->getJson('/api/bookings/lookup?booking_code='.$bookingCode);

        $lookup
            ->assertOk()
            ->assertJsonPath('data.id', $bookingId)
            ->assertJsonPath('data.booking_code', $bookingCode)
            ->assertJsonPath('data.status', 'BOOKED');

        $checkIn = $this->withHeaders([
            'X-Tenant-Id' => (string) $tenant->id,
        ])->postJson("/api/bookings/{$bookingId}/check-in", [
            'channel' => 'WEB',
            'notes' => 'Arrived on time',
        ]);

        $checkIn
            ->assertOk()
            ->assertJsonPath('data.booking_id', $bookingId)
            ->assertJsonPath('data.status', 'CHECKED_IN');

        $this->assertDatabaseHas('bookings', [
            'id' => $bookingId,
            'tenant_id' => $tenant->id,
            'status' => 'CHECKED_IN',
        ]);

        $this->assertDatabaseHas('queue_tickets', [
            'booking_id' => $bookingId,
            'tenant_id' => $tenant->id,
            'service_id' => $service->id,
            'status' => 'CHECKED_IN',
        ]);
    }

    public function test_hybrid_booking_creates_booked_ticket_and_check_in_reuses_it(): void
    {
        [$tenant, $service] = $this->bookingFixture('HYBRID');

        $created = $this->withHeaders([
            'X-Tenant-Id' => (string) $tenant->id,
        ])->postJson('/api/bookings/hybrid', [
            'service_id' => $service->id,
            'channel' => 'WEB',
            'visitor_name' => 'Hybrid Visitor',
            'visitor_phone' => '08123456780',
            'visitor_email' => 'hybrid@example.test',
            'booking_date' => '2026-04-10',
            'slot_start_at' => '2026-04-10T10:00:00',
            'slot_end_at' => '2026-04-10T10:30:00',
        ]);

        $created
            ->assertCreated()
            ->assertJsonPath('data.status', 'BOOKED')
            ->assertJsonPath('data.queue_ticket.status', 'BOOKED');

        $bookingId = (int) $created->json('data.id');
        $ticketId = (int) $created->json('data.queue_ticket.id');

        $this->withHeaders([
            'X-Tenant-Id' => (string) $tenant->id,
        ])->postJson("/api/bookings/{$bookingId}/check-in", [
            'channel' => 'WEB',
        ])
            ->assertOk()
            ->assertJsonPath('data.id', $ticketId)
            ->assertJsonPath('data.status', 'CHECKED_IN');

        $this->assertSame(1, QueueTicket::query()->where('booking_id', $bookingId)->count());
        $this->assertDatabaseHas('queue_tickets', [
            'id' => $ticketId,
            'booking_id' => $bookingId,
            'status' => 'CHECKED_IN',
        ]);
    }

    public function test_public_booking_is_rejected_when_service_is_closed_or_outside_operating_hours(): void
    {
        [$tenant, $service] = $this->bookingFixture('BOOKING');

        $this->withHeaders([
            'X-Tenant-Id' => (string) $tenant->id,
        ])->postJson('/api/bookings', [
            'service_id' => $service->id,
            'channel' => 'WEB',
            'visitor_name' => 'Closed Day Visitor',
            'visitor_phone' => '08111111111',
            'visitor_email' => 'closed-day@example.test',
            'booking_date' => '2026-04-12',
            'slot_start_at' => '2026-04-12T09:00:00',
            'slot_end_at' => '2026-04-12T09:30:00',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['booking_date']);

        $this->withHeaders([
            'X-Tenant-Id' => (string) $tenant->id,
        ])->postJson('/api/bookings', [
            'service_id' => $service->id,
            'channel' => 'WEB',
            'visitor_name' => 'Early Visitor',
            'visitor_phone' => '08222222222',
            'visitor_email' => 'early@example.test',
            'booking_date' => '2026-04-10',
            'slot_start_at' => '2026-04-10T07:30:00',
            'slot_end_at' => '2026-04-10T08:30:00',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['slot_start_at']);
    }

    public function test_public_booking_can_resolve_tenant_by_code_header(): void
    {
        [$tenant, $service] = $this->bookingFixture('BOOKING');

        $created = $this->withHeaders([
            'X-Tenant-Code' => strtoupper($tenant->code),
        ])->postJson('/api/bookings', [
            'service_id' => $service->id,
            'channel' => 'WEB',
            'visitor_name' => 'Tenant Code Visitor',
            'visitor_phone' => '08177777777',
            'visitor_email' => 'tenant-code@example.test',
            'booking_date' => '2026-04-10',
            'slot_start_at' => '2026-04-10T09:00:00',
            'slot_end_at' => '2026-04-10T09:30:00',
        ]);

        $created
            ->assertCreated()
            ->assertJsonPath('data.tenant_id', $tenant->id)
            ->assertJsonPath('data.service_id', $service->id);

        $bookingCode = (string) $created->json('data.booking_code');

        $this->withHeaders([
            'X-Tenant-Code' => strtoupper($tenant->code),
        ])->getJson('/api/bookings/lookup?booking_code='.$bookingCode)
            ->assertOk()
            ->assertJsonPath('data.booking_code', $bookingCode)
            ->assertJsonPath('data.tenant_id', $tenant->id);
    }

    public function test_public_booking_availability_returns_remaining_quota_for_selected_date(): void
    {
        [$tenant, $service] = $this->bookingFixture('BOOKING');

        Booking::query()->create([
            'tenant_id' => $tenant->id,
            'location_id' => $service->location_id,
            'service_id' => $service->id,
            'booking_code' => 'BKG-USED01',
            'visitor_name' => 'Existing Visitor',
            'visitor_phone' => '08120000000',
            'visitor_email' => 'existing@example.test',
            'booking_date' => '2026-04-10',
            'slot_start_at' => '2026-04-10 09:00:00',
            'slot_end_at' => '2026-04-10 09:15:00',
            'status' => 'BOOKED',
        ]);

        $this->withHeaders([
            'X-Tenant-Id' => (string) $tenant->id,
        ])->getJson('/api/bookings/availability?quota_date=2026-04-10')
            ->assertOk()
            ->assertJsonPath('data.0.service_id', $service->id)
            ->assertJsonPath('data.0.effective_quota.booking_quota', 10)
            ->assertJsonPath('data.0.remaining.booking_remaining', 9)
            ->assertJsonPath('data.0.queue_mode', 'BOOKING');
    }

    private function bookingFixture(string $queueMode): array
    {
        $tenant = Tenant::query()->create([
            'code' => strtolower($queueMode).'-tenant',
            'name' => $queueMode.' Tenant',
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

        $service = Service::query()->create([
            'tenant_id' => $tenant->id,
            'location_id' => $location->id,
            'code' => $queueMode === 'HYBRID' ? 'HYB' : 'BKG',
            'name' => $queueMode === 'HYBRID' ? 'Hybrid Service' : 'Booking Service',
            'queue_mode' => $queueMode,
            'status' => 'ACTIVE',
            'queue_prefix' => $queueMode === 'HYBRID' ? 'H' : 'B',
            'queue_number_padding' => 3,
            'daily_quota' => 10,
            'booking_quota' => 10,
            'onsite_quota' => $queueMode === 'HYBRID' ? 10 : 0,
            'estimated_service_minutes' => 15,
            'open_time' => '08:00:00',
            'close_time' => '16:00:00',
            'closed_weekdays' => [0],
        ]);

        return [$tenant, $service];
    }
}
