<?php

namespace App\Http\Requests\Queue;

use App\Http\Requests\ApiFormRequest;

class StartQueueServiceRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'counter_id' => ['nullable', 'integer'],
        ];
    }
}
