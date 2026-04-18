<?php

namespace App\Http\Requests\Queue;

use App\Http\Requests\ApiFormRequest;

class TransferQueueRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'to_service_id' => ['nullable', 'integer'],
            'to_counter_id' => ['nullable', 'integer'],
            'reason' => ['nullable', 'string'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            if (! $this->filled('to_service_id') && ! $this->filled('to_counter_id')) {
                $validator->errors()->add('to_service_id', 'to_service_id or to_counter_id is required.');
            }
        });
    }
}
