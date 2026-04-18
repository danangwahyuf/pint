<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ServiceDailyQuotaResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'service_id' => $this['service_id'],
            'service_code' => $this['service_code'],
            'service_name' => $this['service_name'],
            'location_id' => $this['location_id'],
            'queue_mode' => $this['queue_mode'],
            'estimated_service_minutes' => $this['estimated_service_minutes'],
            'open_time' => $this['open_time'],
            'close_time' => $this['close_time'],
            'closed_weekdays' => $this['closed_weekdays'],
            'weekly_schedule' => $this['weekly_schedule'],
            'booking_fields' => $this['booking_fields'],
            'quota_date' => $this['quota_date'],
            'weekday' => $this['weekday'],
            'weekday_label' => $this['weekday_label'],
            'base_quota' => [
                'daily_quota' => $this['base_daily_quota'],
                'booking_quota' => $this['base_booking_quota'],
                'onsite_quota' => $this['base_onsite_quota'],
            ],
            'weekday_default_quota' => [
                'id' => $this['weekday_default_id'],
                'daily_quota' => $this['weekday_default_daily_quota'],
                'booking_quota' => $this['weekday_default_booking_quota'],
                'onsite_quota' => $this['weekday_default_onsite_quota'],
            ],
            'override_quota' => [
                'id' => $this['override_id'],
                'daily_quota' => $this['override_daily_quota'],
                'booking_quota' => $this['override_booking_quota'],
                'onsite_quota' => $this['override_onsite_quota'],
            ],
            'effective_quota' => [
                'daily_quota' => $this['effective_daily_quota'],
                'booking_quota' => $this['effective_booking_quota'],
                'onsite_quota' => $this['effective_onsite_quota'],
            ],
            'usage' => [
                'daily_used' => $this['daily_used'],
                'booking_used' => $this['booking_used'],
                'onsite_used' => $this['onsite_used'],
            ],
            'remaining' => [
                'daily_remaining' => $this['daily_remaining'],
                'booking_remaining' => $this['booking_remaining'],
                'onsite_remaining' => $this['onsite_remaining'],
            ],
            'effective_source' => $this['effective_source'],
            'has_weekday_default' => $this['has_weekday_default'],
            'has_override' => $this['has_override'],
        ];
    }
}
