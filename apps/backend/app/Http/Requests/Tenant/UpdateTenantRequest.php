<?php

namespace App\Http\Requests\Tenant;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

class UpdateTenantRequest extends ApiFormRequest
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
        $tenantId = (int) $this->route('tenantId');

        return [
            'code' => ['required', 'string', 'max:50', Rule::unique('tenants', 'code')->ignore($tenantId)],
            'name' => ['required', 'string', 'max:200'],
            'status' => ['required', Rule::in(['ACTIVE', 'INACTIVE'])],
            'timezone' => ['required', 'string', 'max:60'],
            'contact_email' => ['nullable', 'email', 'max:200'],
            'contact_phone' => ['nullable', 'string', 'max:40'],
        ];
    }
}
