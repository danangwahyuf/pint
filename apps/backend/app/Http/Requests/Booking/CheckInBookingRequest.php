<?php

namespace App\Http\Requests\Booking;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

class CheckInBookingRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'channel' => ['nullable', Rule::in(['KIOSK', 'WEB', 'OFFICER'])],
            'notes' => ['nullable', 'string'],
        ];
    }
}
