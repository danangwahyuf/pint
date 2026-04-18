<?php

namespace App\Models;

use App\Domain\Services\QueueMode;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Service extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'location_id',
        'code',
        'name',
        'queue_mode',
        'status',
        'queue_prefix',
        'queue_number_padding',
        'daily_quota',
        'booking_quota',
        'onsite_quota',
        'estimated_service_minutes',
        'open_time',
        'close_time',
        'closed_weekdays',
        'weekly_schedule',
        'booking_fields',
    ];

    protected function casts(): array
    {
        return [
            'queue_mode' => QueueMode::class,
            'closed_weekdays' => 'array',
            'weekly_schedule' => 'array',
            'booking_fields' => 'array',
        ];
    }

    public function getWeeklyScheduleAttribute($value): array
    {
        $decoded = is_array($value) ? $value : json_decode((string) $value, true);

        if (is_array($decoded) && $decoded !== []) {
            return collect($decoded)
                ->map(fn (array $day) => [
                    'weekday' => (int) ($day['weekday'] ?? 0),
                    'label' => (string) ($day['label'] ?? $this->weekdayLabel((int) ($day['weekday'] ?? 0))),
                    'is_open' => (bool) ($day['is_open'] ?? false),
                    'open_time' => $day['open_time'] ?? null,
                    'close_time' => $day['close_time'] ?? null,
                ])
                ->sortBy('weekday')
                ->values()
                ->all();
        }

        $rawClosedWeekdays = $this->getRawOriginal('closed_weekdays');
        $closedWeekdays = collect(is_array($rawClosedWeekdays) ? $rawClosedWeekdays : json_decode((string) $rawClosedWeekdays, true) ?? []);

        return collect(range(0, 6))
            ->map(function (int $weekday) use ($closedWeekdays): array {
                return [
                    'weekday' => $weekday,
                    'label' => $this->weekdayLabel($weekday),
                    'is_open' => ! $closedWeekdays->contains($weekday),
                    'open_time' => $this->attributes['open_time'] ?? null,
                    'close_time' => $this->attributes['close_time'] ?? null,
                ];
            })
            ->all();
    }

    public function scheduleForWeekday(int $weekday): ?array
    {
        return collect($this->weekly_schedule)
            ->first(fn (array $day) => (int) ($day['weekday'] ?? -1) === $weekday);
    }

    public function getBookingFieldsAttribute($value): array
    {
        $decoded = is_array($value) ? $value : json_decode((string) $value, true);

        if (! is_array($decoded) || $decoded === []) {
            return $this->defaultBookingFields();
        }

        $configuredByKey = collect($decoded)
            ->filter(fn ($field) => is_array($field) && isset($field['key']))
            ->keyBy(fn (array $field) => (string) $field['key']);

        return collect($this->defaultBookingFields())
            ->map(function (array $defaultField) use ($configuredByKey): array {
                $configured = $configuredByKey->get($defaultField['key'], []);

                return [
                    'key' => $defaultField['key'],
                    'label' => (string) ($configured['label'] ?? $defaultField['label']),
                    'enabled' => (bool) ($configured['enabled'] ?? $defaultField['enabled']),
                    'required' => (bool) ($configured['required'] ?? $defaultField['required']),
                ];
            })
            ->values()
            ->all();
    }

    public function bookingField(string $key): array
    {
        return collect($this->booking_fields)
            ->first(fn (array $field) => ($field['key'] ?? null) === $key)
            ?? collect($this->defaultBookingFields())->firstWhere('key', $key)
            ?? ['key' => $key, 'label' => $key, 'enabled' => false, 'required' => false];
    }

    private function weekdayLabel(int $weekday): string
    {
        return match ($weekday) {
            0 => 'Minggu',
            1 => 'Senin',
            2 => 'Selasa',
            3 => 'Rabu',
            4 => 'Kamis',
            5 => 'Jumat',
            6 => 'Sabtu',
            default => (string) $weekday,
        };
    }

    private function defaultBookingFields(): array
    {
        return [
            ['key' => 'visitor_phone', 'label' => 'Nomor telepon', 'enabled' => true, 'required' => true],
            ['key' => 'visitor_email', 'label' => 'Email', 'enabled' => true, 'required' => false],
            ['key' => 'notes', 'label' => 'Catatan', 'enabled' => true, 'required' => false],
        ];
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    public function queueTickets(): HasMany
    {
        return $this->hasMany(QueueTicket::class);
    }

    public function counters(): BelongsToMany
    {
        return $this->belongsToMany(Counter::class, 'counter_service')
            ->withTimestamps();
    }
}
