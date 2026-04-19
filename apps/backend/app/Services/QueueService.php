<?php

namespace App\Services;

use App\Domain\Queue\QueueChannel;
use App\Domain\Queue\QueueEventType;
use App\Domain\Queue\QueueStatus;
use App\Domain\Services\QueueMode;
use App\Events\QueueDisplayUpdated;
use App\Exceptions\BusinessRuleException;
use App\Models\Booking;
use App\Models\Counter;
use App\Models\QueueEvent;
use App\Models\QueueTicket;
use App\Models\QueueTransfer;
use App\Models\Service;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class QueueService extends BaseService
{
    public function __construct(
        private readonly DailyQuotaService $dailyQuotaService,
    ) {
    }
    public function takeOnsiteQueue(int $tenantId, array $payload): QueueTicket
    {
        return DB::transaction(function () use ($tenantId, $payload) {
            $service = $this->findService($tenantId, (int) $payload['service_id']);
            $this->ensureServiceModeAllowed($service, [QueueMode::ONSITE, QueueMode::HYBRID]);

            $queueDate = CarbonImmutable::parse($payload['queue_date'] ?? now())->toDateString();
            $this->dailyQuotaService->ensureOnsiteCapacity($tenantId, $service, $queueDate);
            $sequence = $this->generateNextQueueSequence($tenantId, $service->id, $queueDate);
            $now = now();

            $ticket = QueueTicket::query()->create([
                'tenant_id' => $tenantId,
                'location_id' => $service->location_id,
                'service_id' => $service->id,
                'created_by_user_id' => $payload['actor_user_id'] ?? null,
                'queue_code' => $this->formatQueueCode($service, $sequence),
                'queue_number' => $sequence,
                'queue_date' => $queueDate,
                'channel' => QueueChannel::from($payload['channel']),
                'status' => QueueStatus::WAITING,
                'visitor_name' => $payload['visitor_name'] ?? null,
                'visitor_phone' => $payload['visitor_phone'] ?? null,
                'waiting_at' => $now,
                'notes' => $payload['notes'] ?? null,
            ]);

            $this->recordChange($ticket, QueueEventType::CREATED, null, QueueStatus::WAITING, null, $payload['actor_user_id'] ?? null, 'Onsite queue ticket created', [
                'channel' => $payload['channel'],
            ]);

            $this->dailyQuotaService->invalidateAvailabilityCacheForDate($tenantId, $queueDate);

            return $ticket->fresh();
        });
    }

    public function createBooking(int $tenantId, array $payload): Booking
    {
        return DB::transaction(function () use ($tenantId, $payload) {
            $service = $this->findService($tenantId, (int) $payload['service_id']);
            $this->ensureServiceModeAllowed($service, [QueueMode::BOOKING, QueueMode::HYBRID]);

            Service::query()
                ->where('tenant_id', $tenantId)
                ->whereKey($service->id)
                ->lockForUpdate()
                ->first();

            $quotaDate = CarbonImmutable::parse($payload['booking_date'])->toDateString();
            $this->dailyQuotaService->ensureBookingCapacity($tenantId, $service, $quotaDate);

            $booking = Booking::query()->create([
                'tenant_id' => $tenantId,
                'location_id' => $service->location_id,
                'service_id' => $service->id,
                'created_by_user_id' => $payload['actor_user_id'] ?? null,
                'booking_code' => $this->generateBookingCode($service),
                'visitor_name' => $payload['visitor_name'],
                'visitor_phone' => $payload['visitor_phone'] ?? null,
                'visitor_email' => $payload['visitor_email'] ?? null,
                'booking_date' => $payload['booking_date'],
                'slot_start_at' => $payload['slot_start_at'],
                'slot_end_at' => $payload['slot_end_at'],
                'status' => 'BOOKED',
                'notes' => $payload['notes'] ?? null,
            ]);

            if ($service->queue_mode === QueueMode::HYBRID) {
                $queueDate = $quotaDate;
                $sequence = $this->generateNextQueueSequence($tenantId, $service->id, $queueDate);

                $ticket = QueueTicket::query()->create([
                    'tenant_id' => $tenantId,
                    'location_id' => $service->location_id,
                    'service_id' => $service->id,
                    'booking_id' => $booking->id,
                    'created_by_user_id' => $payload['actor_user_id'] ?? null,
                    'queue_code' => $this->formatQueueCode($service, $sequence),
                    'queue_number' => $sequence,
                    'queue_date' => $queueDate,
                    'channel' => QueueChannel::from($payload['channel']),
                    'status' => QueueStatus::BOOKED,
                    'visitor_name' => $payload['visitor_name'],
                    'visitor_phone' => $payload['visitor_phone'] ?? null,
                    'booked_at' => now(),
                    'notes' => $payload['notes'] ?? null,
                ]);

                $this->recordChange($ticket, QueueEventType::CREATED, null, QueueStatus::BOOKED, null, $payload['actor_user_id'] ?? null, 'Hybrid booking created', [
                    'booking_id' => $booking->id,
                ]);
            }

            $this->dailyQuotaService->invalidateAvailabilityCacheForDate($tenantId, $quotaDate);

            return $booking->fresh('queueTicket');
        });
    }

    public function checkInBooking(int $tenantId, int $bookingId, array $payload): QueueTicket
    {
        return DB::transaction(function () use ($tenantId, $bookingId, $payload) {
            $booking = Booking::query()
                ->where('tenant_id', $tenantId)
                ->whereKey($bookingId)
                ->lockForUpdate()
                ->first();

            if (! $booking) {
                throw new BusinessRuleException('Booking not found.', 404);
            }

            if ($booking->status !== 'BOOKED') {
                throw new BusinessRuleException('Only booked bookings can be checked in.');
            }

            $service = $this->findService($tenantId, $booking->service_id);
            $ticket = QueueTicket::query()
                ->where('tenant_id', $tenantId)
                ->where('booking_id', $booking->id)
                ->lockForUpdate()
                ->first();

            if (! $ticket) {
                $queueDate = CarbonImmutable::parse($booking->booking_date)->toDateString();
                $sequence = $this->generateNextQueueSequence($tenantId, $service->id, $queueDate);
                $ticket = QueueTicket::query()->create([
                    'tenant_id' => $tenantId,
                    'location_id' => $booking->location_id,
                    'service_id' => $booking->service_id,
                    'booking_id' => $booking->id,
                    'created_by_user_id' => $payload['actor_user_id'] ?? $booking->created_by_user_id,
                    'queue_code' => $this->formatQueueCode($service, $sequence),
                    'queue_number' => $sequence,
                    'queue_date' => $queueDate,
                    'channel' => QueueChannel::from($payload['channel'] ?? QueueChannel::WEB->value),
                    'status' => QueueStatus::CHECKED_IN,
                    'visitor_name' => $booking->visitor_name,
                    'visitor_phone' => $booking->visitor_phone,
                    'booked_at' => now(),
                    'checked_in_at' => now(),
                    'notes' => $payload['notes'] ?? null,
                ]);

                $fromStatus = null;
            } else {
                $fromStatus = $ticket->status;

                if ($ticket->status !== QueueStatus::BOOKED) {
                    throw new BusinessRuleException('Only booked queue tickets can be checked in.');
                }

                $ticket->fill([
                    'status' => QueueStatus::CHECKED_IN,
                    'checked_in_at' => now(),
                    'notes' => $payload['notes'] ?? $ticket->notes,
                ])->save();
            }

            $booking->fill([
                'status' => 'CHECKED_IN',
                'checked_in_at' => now(),
            ])->save();

            $this->recordChange($ticket, QueueEventType::CHECKED_IN, $fromStatus, QueueStatus::CHECKED_IN, null, $payload['actor_user_id'] ?? null, 'Booking checked in', [
                'booking_id' => $booking->id,
            ]);

            return $ticket->fresh();
        });
    }

    public function callNext(int $tenantId, array $payload): QueueTicket
    {
        return DB::transaction(function () use ($tenantId, $payload) {
            $service = $this->findService($tenantId, (int) $payload['service_id']);
            $counter = $this->findCounter($tenantId, (int) $payload['counter_id'], $service->location_id, $service->id);
            $queueDate = CarbonImmutable::parse($payload['queue_date'] ?? now())->toDateString();

            $ticket = QueueTicket::query()
                ->where('tenant_id', $tenantId)
                ->where('service_id', $service->id)
                ->whereDate('queue_date', $queueDate)
                ->whereIn('status', [QueueStatus::WAITING->value, QueueStatus::CHECKED_IN->value])
                ->orderBy('queue_number')
                ->lockForUpdate()
                ->first();

            if (! $ticket) {
                throw new BusinessRuleException('No queue ticket is ready to be called.', 404);
            }

            $fromStatus = $ticket->status;

            $ticket->fill([
                'current_counter_id' => $counter->id,
                'status' => QueueStatus::CALLED,
                'called_at' => now(),
            ])->save();

            $this->recordChange($ticket, QueueEventType::CALLED, $fromStatus, QueueStatus::CALLED, $counter->id, $payload['actor_user_id'] ?? null, 'Queue ticket called to counter');

            return $ticket->fresh();
        });
    }

    public function startService(int $tenantId, int $queueTicketId, array $payload): QueueTicket
    {
        return DB::transaction(function () use ($tenantId, $queueTicketId, $payload) {
            $ticket = $this->findQueueTicket($tenantId, $queueTicketId, true);

            if ($ticket->status !== QueueStatus::CALLED) {
                throw new BusinessRuleException('Only called tickets can start service.');
            }

            $counter = $this->findCounter(
                $tenantId,
                (int) ($payload['counter_id'] ?? $ticket->current_counter_id),
                $ticket->location_id,
                $ticket->service_id,
            );

            $ticket->fill([
                'current_counter_id' => $counter->id,
                'status' => QueueStatus::SERVING,
                'serving_started_at' => now(),
            ])->save();

            $this->recordChange($ticket, QueueEventType::SERVING_STARTED, QueueStatus::CALLED, QueueStatus::SERVING, $counter->id, $payload['actor_user_id'] ?? null, 'Service started');

            return $ticket->fresh();
        });
    }

    public function finishService(int $tenantId, int $queueTicketId, array $payload): QueueTicket
    {
        return DB::transaction(function () use ($tenantId, $queueTicketId, $payload) {
            $ticket = $this->findQueueTicket($tenantId, $queueTicketId, true);

            if ($ticket->status !== QueueStatus::SERVING) {
                throw new BusinessRuleException('Only serving tickets can be completed.');
            }

            $ticket->fill([
                'status' => QueueStatus::COMPLETED,
                'completed_at' => now(),
                'notes' => $payload['notes'] ?? $ticket->notes,
            ])->save();

            $this->recordChange($ticket, QueueEventType::COMPLETED, QueueStatus::SERVING, QueueStatus::COMPLETED, $ticket->current_counter_id, $payload['actor_user_id'] ?? null, 'Service completed');

            return $ticket->fresh();
        });
    }

    public function skip(int $tenantId, int $queueTicketId, array $payload): QueueTicket
    {
        return DB::transaction(function () use ($tenantId, $queueTicketId, $payload) {
            $ticket = $this->findQueueTicket($tenantId, $queueTicketId, true);

            if (! in_array($ticket->status, [QueueStatus::CALLED, QueueStatus::SERVING], true)) {
                throw new BusinessRuleException('Only called or serving tickets can be skipped.');
            }

            $fromStatus = $ticket->status;

            $ticket->fill([
                'status' => QueueStatus::SKIPPED,
                'skipped_at' => now(),
                'notes' => $payload['notes'] ?? $ticket->notes,
            ])->save();

            $this->recordChange($ticket, QueueEventType::SKIPPED, $fromStatus, QueueStatus::SKIPPED, $ticket->current_counter_id, $payload['actor_user_id'] ?? null, 'Queue ticket skipped');

            return $ticket->fresh();
        });
    }

    public function transfer(int $tenantId, int $queueTicketId, array $payload): QueueTicket
    {
        return DB::transaction(function () use ($tenantId, $queueTicketId, $payload) {
            $ticket = $this->findQueueTicket($tenantId, $queueTicketId, true);

            if (in_array($ticket->status, [QueueStatus::COMPLETED, QueueStatus::CANCELLED], true)) {
                throw new BusinessRuleException('Completed or cancelled tickets cannot be transferred.');
            }

            $toServiceId = isset($payload['to_service_id']) ? (int) $payload['to_service_id'] : $ticket->service_id;
            $toService = $this->findService($tenantId, $toServiceId);
            $toCounterId = isset($payload['to_counter_id']) ? (int) $payload['to_counter_id'] : null;
            $toCounter = $toCounterId ? $this->findCounter($tenantId, $toCounterId, $toService->location_id, $toService->id) : null;

            $fromServiceId = $ticket->service_id;
            $fromCounterId = $ticket->current_counter_id;
            $fromStatus = $ticket->status;
            $newQueueNumber = $ticket->queue_number;
            $newQueueCode = $ticket->queue_code;

            if ($toService->id !== $ticket->service_id) {
                $newQueueNumber = $this->generateNextQueueSequence($tenantId, $toService->id, $ticket->queue_date->toDateString());
                $newQueueCode = $this->formatQueueCode($toService, $newQueueNumber);
            }

            $ticket->fill([
                'location_id' => $toService->location_id,
                'service_id' => $toService->id,
                'current_counter_id' => $toCounter?->id,
                'queue_number' => $newQueueNumber,
                'queue_code' => $newQueueCode,
                'status' => QueueStatus::WAITING,
                'notes' => $payload['reason'] ?? $ticket->notes,
            ])->save();

            QueueTransfer::query()->create([
                'tenant_id' => $tenantId,
                'queue_ticket_id' => $ticket->id,
                'from_service_id' => $fromServiceId,
                'to_service_id' => $toService->id,
                'from_counter_id' => $fromCounterId,
                'to_counter_id' => $toCounter?->id,
                'transferred_by_user_id' => $payload['actor_user_id'] ?? null,
                'reason' => $payload['reason'] ?? null,
                'transferred_at' => now(),
            ]);

            $this->recordChange($ticket, QueueEventType::TRANSFERRED, $fromStatus, QueueStatus::WAITING, $toCounter?->id, $payload['actor_user_id'] ?? null, 'Queue ticket transferred', [
                'from_service_id' => $fromServiceId,
                'to_service_id' => $toService->id,
                'from_counter_id' => $fromCounterId,
                'to_counter_id' => $toCounter?->id,
                'new_queue_code' => $newQueueCode,
            ]);

            $this->dailyQuotaService->invalidateAvailabilityCacheForDate($tenantId, $ticket->queue_date->toDateString());

            return $ticket->fresh();
        });
    }

    public function generatePreviewNumber(int $tenantId, int $serviceId, ?string $queueDate = null): array
    {
        $service = $this->findService($tenantId, $serviceId);
        $date = CarbonImmutable::parse($queueDate ?? now())->toDateString();
        $nextNumber = $this->peekNextQueueSequence($tenantId, $service->id, $date);

        return [
            'queue_date' => $date,
            'queue_number' => $nextNumber,
            'queue_code' => $this->formatQueueCode($service, $nextNumber),
        ];
    }

    private function findService(int $tenantId, int $serviceId): Service
    {
        $service = Service::query()->where('tenant_id', $tenantId)->whereKey($serviceId)->first();

        if (! $service) {
            throw new BusinessRuleException('Service not found.', 404);
        }

        if ($service->status !== 'ACTIVE') {
            throw new BusinessRuleException('Service is inactive.');
        }

        return $service;
    }

    private function findCounter(int $tenantId, int $counterId, int $locationId, ?int $serviceId = null): Counter
    {
        $counter = Counter::query()
            ->with('services:id')
            ->where('tenant_id', $tenantId)
            ->where('location_id', $locationId)
            ->whereKey($counterId)
            ->first();

        if (! $counter) {
            throw new BusinessRuleException('Counter not found.', 404);
        }

        if ($counter->status !== 'ACTIVE' || ! $counter->is_active_for_calling) {
            throw new BusinessRuleException('Counter is not available.');
        }

        if ($serviceId !== null && ! $counter->services->contains('id', $serviceId)) {
            throw new BusinessRuleException('Counter is not assigned to this service.', 422);
        }

        return $counter;
    }

    private function findQueueTicket(int $tenantId, int $queueTicketId, bool $lock = false): QueueTicket
    {
        $query = QueueTicket::query()->where('tenant_id', $tenantId)->whereKey($queueTicketId);

        if ($lock) {
            $query->lockForUpdate();
        }

        $ticket = $query->first();

        if (! $ticket) {
            throw new BusinessRuleException('Queue ticket not found.', 404);
        }

        return $ticket;
    }

    private function ensureServiceModeAllowed(Service $service, array $allowedModes): void
    {
        if (! in_array($service->queue_mode, $allowedModes, true)) {
            throw new BusinessRuleException('Service mode does not allow this operation.');
        }
    }

    private function generateNextQueueSequence(int $tenantId, int $serviceId, string $queueDate): int
    {
        Service::query()->where('tenant_id', $tenantId)->whereKey($serviceId)->lockForUpdate()->first();

        return $this->peekNextQueueSequence($tenantId, $serviceId, $queueDate);
    }

    private function peekNextQueueSequence(int $tenantId, int $serviceId, string $queueDate): int
    {
        return ((int) QueueTicket::query()
            ->where('tenant_id', $tenantId)
            ->where('service_id', $serviceId)
            ->whereDate('queue_date', $queueDate)
            ->max('queue_number')) + 1;
    }

    private function formatQueueCode(Service $service, int $sequence): string
    {
        return sprintf('%s-%s', $service->queue_prefix, str_pad((string) $sequence, $service->queue_number_padding, '0', STR_PAD_LEFT));
    }

    private function generateBookingCode(Service $service): string
    {
        return sprintf('%s-%s', $service->code, strtoupper(str()->random(8)));
    }

    private function recordChange(
        QueueTicket $ticket,
        QueueEventType $eventType,
        ?QueueStatus $fromStatus,
        ?QueueStatus $toStatus,
        ?int $counterId = null,
        ?int $userId = null,
        ?string $notes = null,
        ?array $metadata = null,
    ): void {
        $occurredAt = now();

        QueueEvent::query()->create([
            'tenant_id' => $ticket->tenant_id,
            'queue_ticket_id' => $ticket->id,
            'counter_id' => $counterId,
            'user_id' => $userId,
            'event_type' => $eventType->value,
            'from_status' => $fromStatus?->value,
            'to_status' => $toStatus?->value,
            'occurred_at' => $occurredAt,
            'notes' => $notes,
            'metadata' => $metadata,
        ]);

        if (! $this->shouldBroadcastDisplay($eventType, $fromStatus, $toStatus)) {
            return;
        }

        $freshTicket = $ticket->fresh(['service', 'currentCounter', 'booking']);

        event(new QueueDisplayUpdated(
            tenantId: $freshTicket->tenant_id,
            locationId: $freshTicket->location_id,
            serviceId: $freshTicket->service_id,
            payload: [
                'event_type' => $eventType->value,
                'queue_ticket' => [
                    'id' => $freshTicket->id,
                    'queue_code' => $freshTicket->queue_code,
                    'queue_number' => $freshTicket->queue_number,
                    'queue_date' => $freshTicket->queue_date?->toDateString(),
                    'status' => $freshTicket->status?->value ?? $freshTicket->status,
                    'channel' => $freshTicket->channel?->value ?? $freshTicket->channel,
                    'visitor_name' => $freshTicket->visitor_name,
                    'service' => [
                        'id' => $freshTicket->service?->id,
                        'name' => $freshTicket->service?->name,
                        'code' => $freshTicket->service?->code,
                    ],
                    'counter' => [
                        'id' => $freshTicket->currentCounter?->id,
                        'name' => $freshTicket->currentCounter?->name,
                        'code' => $freshTicket->currentCounter?->code,
                    ],
                    'booking_id' => $freshTicket->booking_id,
                    'called_at' => $freshTicket->called_at?->toIso8601String(),
                    'serving_started_at' => $freshTicket->serving_started_at?->toIso8601String(),
                    'completed_at' => $freshTicket->completed_at?->toIso8601String(),
                    'skipped_at' => $freshTicket->skipped_at?->toIso8601String(),
                ],
                'from_status' => $fromStatus?->value,
                'to_status' => $toStatus?->value,
                'occurred_at' => $occurredAt->toIso8601String(),
                'notes' => $notes,
                'metadata' => $metadata,
            ],
        ));
    }

    private function shouldBroadcastDisplay(
        QueueEventType $eventType,
        ?QueueStatus $fromStatus,
        ?QueueStatus $toStatus,
    ): bool {
        if (in_array($eventType, [QueueEventType::CALLED, QueueEventType::TRANSFERRED], true)) {
            return true;
        }

        return $fromStatus?->value !== $toStatus?->value;
    }
}


