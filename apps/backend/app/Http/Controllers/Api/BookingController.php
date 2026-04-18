<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Booking\CheckInBookingRequest;
use App\Http\Requests\Booking\StoreBookingRequest;
use App\Http\Resources\BookingResource;
use App\Http\Resources\QueueTicketResource;
use App\Http\Resources\ServiceDailyQuotaResource;
use App\Models\Booking;
use App\Services\DailyQuotaService;
use App\Services\QueueService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BookingController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly QueueService $queueService,
        private readonly DailyQuotaService $dailyQuotaService,
    ) {
    }

    public function availability(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'quota_date' => ['required', 'date'],
        ]);

        $rows = $this->dailyQuotaService
            ->listForDate($this->tenantId($request), $validated['quota_date'])
            ->filter(fn (array $row) => in_array($row['queue_mode'], ['BOOKING', 'HYBRID'], true))
            ->values();

        return $this->success(ServiceDailyQuotaResource::collection($rows), 'Public booking availability retrieved.');
    }

    public function lookup(Request $request): JsonResponse
    {
        $bookingCode = strtoupper(trim((string) $request->query('booking_code', '')));

        abort_if($bookingCode === '', 422, 'booking_code query parameter is required.');

        $booking = Booking::query()
            ->with(['service:id,code,name', 'location:id,code,name', 'queueTicket'])
            ->where('tenant_id', $this->tenantId($request))
            ->where('booking_code', $bookingCode)
            ->firstOrFail();

        return $this->success(new BookingResource($booking), 'Booking retrieved.');
    }

    public function store(StoreBookingRequest $request): JsonResponse
    {
        $booking = $this->queueService->createBooking($this->tenantId($request), [
            ...$request->validated(),
            'actor_user_id' => $this->actorUserId($request),
        ]);

        return $this->success(new BookingResource($booking), 'Booking created.', 201);
    }

    public function storeHybrid(StoreBookingRequest $request): JsonResponse
    {
        $booking = $this->queueService->createBooking($this->tenantId($request), [
            ...$request->validated(),
            'actor_user_id' => $this->actorUserId($request),
        ]);

        return $this->success(new BookingResource($booking), 'Hybrid booking created.', 201);
    }

    public function checkIn(CheckInBookingRequest $request, int $bookingId): JsonResponse
    {
        $ticket = $this->queueService->checkInBooking($this->tenantId($request), $bookingId, [
            ...$request->validated(),
            'actor_user_id' => $this->actorUserId($request),
        ]);

        return $this->success(new QueueTicketResource($ticket), 'Booking checked in.');
    }

    private function tenantId(Request $request): int
    {
        return (int) $request->attributes->get('tenant_id');
    }

    private function actorUserId(Request $request): ?int
    {
        $userId = $request->attributes->get('actor_user_id');

        return $userId !== null ? (int) $userId : null;
    }
}
