<?php

namespace App\Http\Requests\Queue;

use App\Http\Requests\ApiFormRequest;

class CallNextQueueRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'service_id' => ['required', 'integer'],
            'counter_id' => ['required', 'integer'],
            'queue_date' => ['nullable', 'date'],
        ];
    }
}
