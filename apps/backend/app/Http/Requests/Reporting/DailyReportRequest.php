<?php

namespace App\Http\Requests\Reporting;

use App\Http\Requests\ApiFormRequest;

class DailyReportRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'date' => ['required', 'date'],
            'location_id' => ['nullable', 'integer'],
            'service_id' => ['nullable', 'integer'],
        ];
    }
}
