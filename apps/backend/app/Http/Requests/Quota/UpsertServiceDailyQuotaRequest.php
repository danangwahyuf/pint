<?php

namespace App\Http\Requests\Quota;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

class UpsertServiceDailyQuotaRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $tenantId = (int) $this->attributes->get('tenant_id');

        return [
            'quota_date' => ['required', 'date'],
            'daily_quota' => ['nullable', 'integer', 'min:0'],
            'booking_quota' => ['nullable', 'integer', 'min:0'],
            'onsite_quota' => ['nullable', 'integer', 'min:0'],
            'service_id' => [
                'sometimes',
                'integer',
                Rule::exists('services', 'id')->where(fn ($query) => $query->where('tenant_id', $tenantId)),
            ],
        ];
    }
}
