<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Queue\CallNextQueueRequest;
use App\Http\Requests\Queue\FinishQueueServiceRequest;
use App\Http\Requests\Queue\PreviewQueueNumberRequest;
use App\Http\Requests\Queue\SkipQueueRequest;
use App\Http\Requests\Queue\StartQueueServiceRequest;
use App\Http\Requests\Queue\TakeOnsiteQueueRequest;
use App\Http\Requests\Queue\TransferQueueRequest;
use App\Http\Resources\QueueTicketResource;
use App\Models\QueueEvent;
use App\Models\QueueTicket;
use App\Services\QueueService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class QueueController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly QueueService $queueService,
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $statuses = collect(explode(',', (string) $request->query('statuses', '')))
            ->map(fn (string $status) => strtoupper(trim($status)))
            ->filter()
            ->values()
            ->all();

        $tickets = QueueTicket::query()
            ->with(['service:id,code,name', 'currentCounter:id,code,name'])
            ->where('tenant_id', $this->tenantId($request))
            ->when($request->integer('location_id'), fn ($query, $locationId) => $query->where('location_id', $locationId))
            ->when($request->integer('service_id'), fn ($query, $serviceId) => $query->where('service_id', $serviceId))
            ->when($request->integer('counter_id'), fn ($query, $counterId) => $query->where('current_counter_id', $counterId))
            ->when($request->query('queue_date'), fn ($query, $queueDate) => $query->whereDate('queue_date', $queueDate))
            ->when($statuses !== [], fn ($query) => $query->whereIn('status', $statuses))
            ->orderBy('queue_date')
            ->orderBy('queue_number')
            ->get();

        return $this->success(QueueTicketResource::collection($tickets), 'Queue tickets retrieved.');
    }

    public function stream(Request $request): StreamedResponse
    {
        $tenantId = $this->tenantId($request);
        $lastEventId = max(0, (int) $request->query('last_event_id', 0));
        $locationId = $request->integer('location_id') ?: null;
        $serviceId = $request->integer('service_id') ?: null;
        $counterId = $request->integer('counter_id') ?: null;
        $queueDate = $request->query('queue_date');

        return response()->stream(function () use ($tenantId, &$lastEventId, $locationId, $serviceId, $counterId, $queueDate): void {
            @ini_set('output_buffering', 'off');
            @ini_set('zlib.output_compression', '0');
            @set_time_limit(0);

            $startedAt = microtime(true);
            $lastHeartbeatAt = microtime(true);

            while (! connection_aborted() && (microtime(true) - $startedAt) < 25) {
                $events = QueueEvent::query()
                    ->with(['queueTicket.service:id,code,name', 'queueTicket.currentCounter:id,code,name'])
                    ->where('tenant_id', $tenantId)
                    ->where('id', '>', $lastEventId)
                    ->whereHas('queueTicket', function ($query) use ($locationId, $serviceId, $counterId, $queueDate): void {
                        $query
                            ->when($locationId, fn ($ticketQuery, $value) => $ticketQuery->where('location_id', $value))
                            ->when($serviceId, fn ($ticketQuery, $value) => $ticketQuery->where('service_id', $value))
                            ->when($counterId, fn ($ticketQuery, $value) => $ticketQuery->where('current_counter_id', $value))
                            ->when($queueDate, fn ($ticketQuery, $value) => $ticketQuery->whereDate('queue_date', $value));
                    })
                    ->orderBy('id')
                    ->limit(20)
                    ->get();

                foreach ($events as $event) {
                    $lastEventId = $event->id;

                    echo 'id: '.$event->id."\n";
                    echo "event: queue.ticket.changed\n";
                    echo 'data: '.json_encode($this->mapQueueEventPayload($event), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)."\n\n";
                    @ob_flush();
                    flush();
                }

                if ($events->isEmpty() && (microtime(true) - $lastHeartbeatAt) >= 10) {
                    echo "event: heartbeat\n";
                    echo 'data: '.json_encode([
                        'event_type' => 'heartbeat',
                        'occurred_at' => now()->toIso8601String(),
                    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)."\n\n";
                    @ob_flush();
                    flush();
                    $lastHeartbeatAt = microtime(true);
                }

                usleep(750000);
            }
        }, 200, [
            'Content-Type' => 'text/event-stream',
            'Cache-Control' => 'no-cache, no-transform',
            'Connection' => 'keep-alive',
            'X-Accel-Buffering' => 'no',
        ]);
    }

    public function previewNumber(PreviewQueueNumberRequest $request): JsonResponse
    {
        $payload = $this->queueService->generatePreviewNumber(
            $this->tenantId($request),
            (int) $request->validated('service_id'),
            $request->validated('queue_date')
        );

        return $this->success($payload, 'Queue number preview retrieved.');
    }

    public function take(TakeOnsiteQueueRequest $request): JsonResponse
    {
        $ticket = $this->queueService->takeOnsiteQueue($this->tenantId($request), [
            ...$request->validated(),
            'actor_user_id' => $this->actorUserId($request),
        ]);

        return $this->success(new QueueTicketResource($ticket), 'Queue ticket created.', 201);
    }

    public function callNext(CallNextQueueRequest $request): JsonResponse
    {
        $ticket = $this->queueService->callNext($this->tenantId($request), [
            ...$request->validated(),
            'actor_user_id' => $this->actorUserId($request),
        ]);

        return $this->success(new QueueTicketResource($ticket), 'Next queue ticket called.');
    }

    public function startService(StartQueueServiceRequest $request, int $queueTicketId): JsonResponse
    {
        $ticket = $this->queueService->startService($this->tenantId($request), $queueTicketId, [
            ...$request->validated(),
            'actor_user_id' => $this->actorUserId($request),
        ]);

        return $this->success(new QueueTicketResource($ticket), 'Queue service started.');
    }

    public function finishService(FinishQueueServiceRequest $request, int $queueTicketId): JsonResponse
    {
        $ticket = $this->queueService->finishService($this->tenantId($request), $queueTicketId, [
            ...$request->validated(),
            'actor_user_id' => $this->actorUserId($request),
        ]);

        return $this->success(new QueueTicketResource($ticket), 'Queue service finished.');
    }

    public function skip(SkipQueueRequest $request, int $queueTicketId): JsonResponse
    {
        $ticket = $this->queueService->skip($this->tenantId($request), $queueTicketId, [
            ...$request->validated(),
            'actor_user_id' => $this->actorUserId($request),
        ]);

        return $this->success(new QueueTicketResource($ticket), 'Queue ticket skipped.');
    }

    public function transfer(TransferQueueRequest $request, int $queueTicketId): JsonResponse
    {
        $ticket = $this->queueService->transfer($this->tenantId($request), $queueTicketId, [
            ...$request->validated(),
            'actor_user_id' => $this->actorUserId($request),
        ]);

        return $this->success(new QueueTicketResource($ticket), 'Queue ticket transferred.');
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

    private function mapQueueEventPayload(QueueEvent $event): array
    {
        $ticket = $event->queueTicket;

        return [
            'event_id' => $event->id,
            'event_type' => $event->event_type?->value ?? $event->event_type,
            'from_status' => $event->from_status?->value ?? $event->from_status,
            'to_status' => $event->to_status?->value ?? $event->to_status,
            'occurred_at' => $event->occurred_at?->toIso8601String(),
            'notes' => $event->notes,
            'metadata' => $event->metadata,
            'queue_ticket' => $ticket ? [
                'id' => $ticket->id,
                'queue_code' => $ticket->queue_code,
                'queue_number' => $ticket->queue_number,
                'queue_date' => $ticket->queue_date?->toDateString(),
                'status' => $ticket->status?->value ?? $ticket->status,
                'channel' => $ticket->channel?->value ?? $ticket->channel,
                'current_counter_id' => $ticket->current_counter_id,
                'visitor_name' => $ticket->visitor_name,
                'service' => [
                    'id' => $ticket->service?->id,
                    'name' => $ticket->service?->name,
                    'code' => $ticket->service?->code,
                ],
                'counter' => [
                    'id' => $ticket->currentCounter?->id,
                    'name' => $ticket->currentCounter?->name,
                    'code' => $ticket->currentCounter?->code,
                ],
                'called_at' => $ticket->called_at?->toIso8601String(),
                'serving_started_at' => $ticket->serving_started_at?->toIso8601String(),
                'completed_at' => $ticket->completed_at?->toIso8601String(),
                'skipped_at' => $ticket->skipped_at?->toIso8601String(),
                'updated_at' => $ticket->updated_at?->toIso8601String(),
            ] : null,
        ];
    }
}
