<?php

namespace App\Http\Requests\Queue;

use App\Http\Requests\ApiFormRequest;

class FinishQueueServiceRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'notes' => ['nullable', 'string'],
        ];
    }
}
