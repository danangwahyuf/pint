<?php

namespace App\Http\Requests\Queue;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

class TakeOnsiteQueueRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'service_id' => ['required', 'integer'],
            'channel' => ['required', Rule::in(['KIOSK', 'WEB', 'OFFICER'])],
            'queue_date' => ['nullable', 'date'],
            'visitor_name' => ['nullable', 'string', 'max:200'],
            'visitor_phone' => ['nullable', 'string', 'max:40'],
            'notes' => ['nullable', 'string'],
        ];
    }
}
