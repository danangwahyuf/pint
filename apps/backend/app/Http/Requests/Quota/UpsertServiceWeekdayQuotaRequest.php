<?php

namespace App\Http\Requests\Quota;

use App\Http\Requests\ApiFormRequest;

class UpsertServiceWeekdayQuotaRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'daily_quota' => ['nullable', 'integer', 'min:0'],
            'booking_quota' => ['nullable', 'integer', 'min:0'],
            'onsite_quota' => ['nullable', 'integer', 'min:0'],
        ];
    }
}
