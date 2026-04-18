<?php

namespace App\Http\Requests\Counter;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

class StoreCounterRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'code' => strtoupper((string) $this->input('code')),
            'status' => strtoupper((string) $this->input('status')),
        ]);
    }

    public function rules(): array
    {
        $tenantId = (int) $this->attributes->get('tenant_id');
        $locationId = (int) $this->input('location_id');

        return [
            'location_id' => [
                'required',
                'integer',
                Rule::exists('locations', 'id')->where(fn ($query) => $query->where('tenant_id', $tenantId)),
            ],
            'current_user_id' => [
                'nullable',
                'integer',
                Rule::exists('users', 'id')->where(fn ($query) => $query->where('tenant_id', $tenantId)),
            ],
            'code' => [
                'required',
                'string',
                'max:50',
                Rule::unique('counters', 'code')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->where('location_id', $locationId)),
            ],
            'name' => ['required', 'string', 'max:200'],
            'status' => ['required', Rule::in(['ACTIVE', 'INACTIVE'])],
            'is_active_for_calling' => ['required', 'boolean'],
            'service_ids' => ['required', 'array', 'min:1'],
            'service_ids.*' => [
                'integer',
                'distinct',
                Rule::exists('services', 'id')->where(
                    fn ($query) => $query
                        ->where('tenant_id', $tenantId)
                        ->where('location_id', $locationId)
                ),
            ],
        ];
    }
}
