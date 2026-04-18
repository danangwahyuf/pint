<?php

namespace App\Http\Requests\Location;

use Illuminate\Validation\Rule;

class UpdateLocationRequest extends StoreLocationRequest
{
    public function rules(): array
    {
        $tenantId = (int) $this->attributes->get('tenant_id');
        $locationId = (int) $this->route('locationId');

        return [
            'code' => [
                'required',
                'string',
                'max:50',
                Rule::unique('locations', 'code')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId))
                    ->ignore($locationId),
            ],
            'name' => ['required', 'string', 'max:200'],
            'status' => ['required', Rule::in(['ACTIVE', 'INACTIVE'])],
            'timezone' => ['required', 'string', 'max:60'],
            'address' => ['nullable', 'string'],
            'contact_phone' => ['nullable', 'string', 'max:40'],
        ];
    }
}