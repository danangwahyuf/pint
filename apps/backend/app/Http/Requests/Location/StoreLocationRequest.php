<?php

namespace App\Http\Requests\Location;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

class StoreLocationRequest extends ApiFormRequest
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

        return [
            'code' => [
                'required',
                'string',
                'max:50',
                Rule::unique('locations', 'code')->where(fn ($query) => $query->where('tenant_id', $tenantId)),
            ],
            'name' => ['required', 'string', 'max:200'],
            'status' => ['required', Rule::in(['ACTIVE', 'INACTIVE'])],
            'timezone' => ['required', 'string', 'max:60'],
            'address' => ['nullable', 'string'],
            'contact_phone' => ['nullable', 'string', 'max:40'],
        ];
    }
}