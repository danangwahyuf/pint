<?php

namespace App\Http\Requests\Booking;

use App\Http\Requests\ApiFormRequest;
use App\Models\Service;
use Carbon\CarbonImmutable;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreBookingRequest extends ApiFormRequest
{
    private ?Service $resolvedService = null;

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $tenantId = (int) $this->attributes->get('tenant_id');

        return [
            'service_id' => [
                'required',
                'integer',
                Rule::exists('services', 'id')->where(fn ($query) => $query->where('tenant_id', $tenantId)),
            ],
            'channel' => ['required', Rule::in(['WEB', 'OFFICER'])],
            'visitor_name' => ['required', 'string', 'max:200'],
            'visitor_phone' => ['nullable', 'string', 'max:40'],
            'visitor_email' => ['nullable', 'email', 'max:200'],
            'booking_date' => ['required', 'date'],
            'slot_start_at' => ['required', 'date'],
            'slot_end_at' => ['required', 'date', 'after:slot_start_at'],
            'notes' => ['nullable', 'string'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $service = $this->resolveService();

            if (! $service) {
                return;
            }

            $bookingDate = CarbonImmutable::parse((string) $this->input('booking_date'));
            $slotStart = CarbonImmutable::parse((string) $this->input('slot_start_at'));
            $slotEnd = CarbonImmutable::parse((string) $this->input('slot_end_at'));
            $dailySchedule = $service->scheduleForWeekday($bookingDate->dayOfWeek);

            if ($dailySchedule && ! ($dailySchedule['is_open'] ?? false)) {
                $validator->errors()->add('booking_date', 'Layanan tidak melayani pada hari yang dipilih.');
                return;
            }

            $openTime = $dailySchedule['open_time'] ?? $service->open_time;
            $closeTime = $dailySchedule['close_time'] ?? $service->close_time;

            if ($openTime && $slotStart->format('H:i:s') < $this->normalizeTime($openTime)) {
                $validator->errors()->add('slot_start_at', 'Jam mulai berada di luar jam operasional layanan.');
            }

            if ($closeTime && $slotEnd->format('H:i:s') > $this->normalizeTime($closeTime)) {
                $validator->errors()->add('slot_end_at', 'Jam selesai berada di luar jam operasional layanan.');
            }

            foreach (['visitor_phone', 'visitor_email', 'notes'] as $fieldKey) {
                $fieldConfig = $service->bookingField($fieldKey);
                $fieldValue = trim((string) $this->input($fieldKey, ''));

                if (($fieldConfig['required'] ?? false) && $fieldValue === '') {
                    $validator->errors()->add($fieldKey, sprintf('%s wajib diisi.', $fieldConfig['label'] ?? $fieldKey));
                }
            }
        });
    }

    protected function passedValidation(): void
    {
        $service = $this->resolveService();

        if (! $service) {
            return;
        }

        $payload = [];
        foreach (['visitor_phone', 'visitor_email', 'notes'] as $fieldKey) {
            $fieldConfig = $service->bookingField($fieldKey);
            if (! ($fieldConfig['enabled'] ?? false)) {
                $payload[$fieldKey] = null;
            }
        }

        if ($payload !== []) {
            $this->merge($payload);
        }
    }

    private function normalizeTime(string $value): string
    {
        return strlen($value) === 5 ? $value.':00' : $value;
    }

    private function resolveService(): ?Service
    {
        if ($this->resolvedService instanceof Service) {
            return $this->resolvedService;
        }

        $tenantId = (int) $this->attributes->get('tenant_id');

        $this->resolvedService = Service::query()
            ->where('tenant_id', $tenantId)
            ->find((int) $this->input('service_id'));

        return $this->resolvedService;
    }
}
