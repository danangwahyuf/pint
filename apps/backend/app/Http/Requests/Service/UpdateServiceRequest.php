<?php

namespace App\Http\Requests\Service;

use Illuminate\Validation\Rule;

class UpdateServiceRequest extends StoreServiceRequest
{
    public function rules(): array
    {
        $tenantId = (int) $this->attributes->get('tenant_id');
        $serviceId = (int) $this->route('serviceId');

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
                Rule::unique('services', 'code')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId))
                    ->ignore($serviceId),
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
        ];
    }
}
