<?php

namespace App\Http\Requests\Service;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

class StoreServiceRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $weeklySchedule = collect($this->input('weekly_schedule', []))
            ->filter(fn ($value) => is_array($value))
            ->map(function (array $value): array {
                return [
                    'weekday' => (int) ($value['weekday'] ?? 0),
                    'label' => (string) ($value['label'] ?? $this->weekdayLabel((int) ($value['weekday'] ?? 0))),
                    'is_open' => filter_var($value['is_open'] ?? false, FILTER_VALIDATE_BOOL, FILTER_NULL_ON_FAILURE) ?? false,
                    'open_time' => (string) ($value['open_time'] ?? ''),
                    'close_time' => (string) ($value['close_time'] ?? ''),
                ];
            })
            ->sortBy('weekday')
            ->values()
            ->all();

        $closedWeekdays = collect($weeklySchedule)
            ->filter(fn (array $day) => ! ($day['is_open'] ?? false))
            ->map(fn (array $day) => (int) $day['weekday'])
            ->values()
            ->all();

        $firstOpenDay = collect($weeklySchedule)->first(fn (array $day) => $day['is_open'] ?? false);
        $bookingFields = collect($this->input('booking_fields', $this->defaultBookingFields()))
            ->filter(fn ($value) => is_array($value))
            ->map(function (array $value): array {
                return [
                    'key' => (string) ($value['key'] ?? ''),
                    'label' => (string) ($value['label'] ?? ''),
                    'enabled' => filter_var($value['enabled'] ?? false, FILTER_VALIDATE_BOOL, FILTER_NULL_ON_FAILURE) ?? false,
                    'required' => filter_var($value['required'] ?? false, FILTER_VALIDATE_BOOL, FILTER_NULL_ON_FAILURE) ?? false,
                ];
            })
            ->values()
            ->all();

        $this->merge([
            'code' => strtoupper((string) $this->input('code')),
            'queue_mode' => strtoupper((string) $this->input('queue_mode')),
            'status' => strtoupper((string) $this->input('status')),
            'queue_prefix' => strtoupper((string) $this->input('queue_prefix')),
            'weekly_schedule' => $weeklySchedule,
            'open_time' => $firstOpenDay['open_time'] ?? $this->input('open_time'),
            'close_time' => $firstOpenDay['close_time'] ?? $this->input('close_time'),
            'closed_weekdays' => $closedWeekdays,
            'booking_fields' => $bookingFields,
        ]);
    }

    public function rules(): array
    {
        $tenantId = (int) $this->attributes->get('tenant_id');

        return [
            'location_id' => [
                'required',
                'integer',
                Rule::exists('locations', 'id')->where(fn ($query) => $query->where('tenant_id', $tenantId)),
            ],
            'code' => [
                'required',
                'string',
                'max:50',
                Rule::unique('services', 'code')->where(fn ($query) => $query->where('tenant_id', $tenantId)),
            ],
            'name' => ['required', 'string', 'max:200'],
            'queue_mode' => ['required', Rule::in(['ONSITE', 'BOOKING', 'HYBRID'])],
            'status' => ['required', Rule::in(['ACTIVE', 'INACTIVE'])],
            'queue_prefix' => ['required', 'string', 'max:10'],
            'queue_number_padding' => ['required', 'integer', 'min:1', 'max:10'],
            'daily_quota' => ['required', 'integer', 'min:0'],
            'booking_quota' => ['required', 'integer', 'min:0'],
            'onsite_quota' => ['required', 'integer', 'min:0'],
            'estimated_service_minutes' => ['nullable', 'integer', 'min:1', 'max:1440'],
            'weekly_schedule' => ['required', 'array', 'size:7'],
            'weekly_schedule.*.weekday' => ['required', 'integer', Rule::in([0, 1, 2, 3, 4, 5, 6])],
            'weekly_schedule.*.is_open' => ['required', 'boolean'],
            'weekly_schedule.*.open_time' => ['required', 'date_format:H:i'],
            'weekly_schedule.*.close_time' => ['required', 'date_format:H:i'],
            'open_time' => ['nullable', 'date_format:H:i'],
            'close_time' => ['nullable', 'date_format:H:i'],
            'closed_weekdays' => ['nullable', 'array'],
            'closed_weekdays.*' => ['integer', Rule::in([0, 1, 2, 3, 4, 5, 6])],
            'booking_fields' => ['nullable', 'array'],
            'booking_fields.*.key' => ['required', Rule::in(['visitor_phone', 'visitor_email', 'notes'])],
            'booking_fields.*.label' => ['required', 'string', 'max:100'],
            'booking_fields.*.enabled' => ['required', 'boolean'],
            'booking_fields.*.required' => ['required', 'boolean'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator): void {
            $weeklySchedule = collect($this->input('weekly_schedule', []));

            if ($weeklySchedule->isEmpty()) {
                return;
            }

            if ($weeklySchedule->where('is_open', true)->isEmpty()) {
                $validator->errors()->add('weekly_schedule', 'Minimal satu hari layanan harus dibuka.');
            }

            $weekdayCounts = $weeklySchedule
                ->map(fn (array $day) => (int) ($day['weekday'] ?? -1))
                ->countBy();

            if ($weekdayCounts->contains(fn (int $count) => $count > 1)) {
                $validator->errors()->add('weekly_schedule', 'Setiap hari hanya boleh diatur satu kali.');
            }

            foreach ($weeklySchedule as $index => $day) {
                if (! ($day['is_open'] ?? false)) {
                    continue;
                }

                if (($day['close_time'] ?? '') <= ($day['open_time'] ?? '')) {
                    $validator->errors()->add("weekly_schedule.{$index}.close_time", 'Jam tutup harus lebih besar dari jam buka.');
                }
            }

            $bookingFields = collect($this->input('booking_fields', []));
            $requiredKeys = ['visitor_phone', 'visitor_email', 'notes'];
            $fieldKeys = $bookingFields->map(fn (array $field) => (string) ($field['key'] ?? ''))->all();

            foreach ($requiredKeys as $requiredKey) {
                if (! in_array($requiredKey, $fieldKeys, true)) {
                    $validator->errors()->add('booking_fields', 'Konfigurasi field booking belum lengkap.');
                }
            }

            foreach ($bookingFields as $index => $field) {
                if (($field['required'] ?? false) && ! ($field['enabled'] ?? false)) {
                    $validator->errors()->add("booking_fields.{$index}.required", 'Field wajib diisi harus ditampilkan.');
                }
            }
        });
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
}
