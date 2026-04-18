<?php

namespace App\Http\Requests\Reporting;

use App\Http\Requests\ApiFormRequest;

class OfficerReportRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'date_from' => ['required', 'date'],
            'date_to' => ['required', 'date', 'after_or_equal:date_from'],
            'location_id' => ['nullable', 'integer'],
            'service_id' => ['nullable', 'integer'],
            'user_id' => ['nullable', 'integer'],
        ];
    }
}
