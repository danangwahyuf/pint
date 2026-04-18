<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Models\Location;
use App\Models\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class DisplaySettingsController extends Controller
{
    use ApiResponse;

    public function show(Request $request): JsonResponse
    {
        $tenant = $this->findTenant($request);
        $locationId = $this->resolveLocationId($request);
        $settings = $this->resolveAnnouncementSettings($tenant->settings ?? [], $locationId);

        return $this->success([
            'location_id' => $locationId,
            'scope' => $locationId ? 'location' : 'tenant',
            'audio_enabled' => (bool) ($settings['audio_enabled'] ?? false),
            'announcement_template' => (string) ($settings['announcement_template'] ?? $this->defaultTemplate()),
        ], 'Display settings retrieved.');
    }

    public function update(Request $request): JsonResponse
    {
        $payload = $request->validate([
            'location_id' => [
                'nullable',
                'integer',
                Rule::exists('locations', 'id')->where(fn ($query) => $query->where('tenant_id', $this->tenantId($request))),
            ],
            'audio_enabled' => ['required', 'boolean'],
            'announcement_template' => ['required', 'string', 'max:500'],
        ]);

        $tenant = $this->findTenant($request);
        $locationId = isset($payload['location_id']) ? (int) $payload['location_id'] : null;
        $settings = $tenant->settings ?? [];
        $announcementSettings = [
            'audio_enabled' => (bool) $payload['audio_enabled'],
            'announcement_template' => trim($payload['announcement_template']),
        ];

        if ($locationId) {
            data_set($settings, "display.announcement_by_location.{$locationId}", $announcementSettings);
        } else {
            data_set($settings, 'display.announcement', $announcementSettings);
        }

        $tenant->forceFill([
            'settings' => $settings,
        ])->save();

        return $this->success([
            'location_id' => $locationId,
            'scope' => $locationId ? 'location' : 'tenant',
            'audio_enabled' => (bool) $announcementSettings['audio_enabled'],
            'announcement_template' => (string) $announcementSettings['announcement_template'],
        ], 'Display settings updated.');
    }

    private function findTenant(Request $request): Tenant
    {
        return Tenant::query()->findOrFail($this->tenantId($request));
    }

    private function tenantId(Request $request): int
    {
        return (int) $request->attributes->get('tenant_id');
    }

    private function resolveLocationId(Request $request): ?int
    {
        $locationId = $request->integer('location_id');
        if (! $locationId) {
            return null;
        }

        $exists = Location::query()
            ->where('tenant_id', $this->tenantId($request))
            ->whereKey($locationId)
            ->exists();

        return $exists ? $locationId : null;
    }

    private function resolveAnnouncementSettings(array $settings, ?int $locationId): array
    {
        $tenantDefaults = data_get($settings, 'display.announcement', []);

        if (! $locationId) {
            return $tenantDefaults;
        }

        return array_merge(
            $tenantDefaults,
            data_get($settings, "display.announcement_by_location.{$locationId}", [])
        );
    }

    private function defaultTemplate(): string
    {
        return 'Nomor antrean {queue_code}{service_suffix}, silakan menuju {counter_name}.';
    }
}
