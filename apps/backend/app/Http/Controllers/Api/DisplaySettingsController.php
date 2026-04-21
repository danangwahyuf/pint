<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Models\Location;
use App\Models\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class DisplaySettingsController extends Controller
{
    use ApiResponse;

    public function show(Request $request): JsonResponse
    {
        $tenant = $this->findTenant($request);
        $locationId = $this->resolveLocationId($request);
        $settings = $this->resolveAnnouncementSettings($tenant->settings ?? [], $locationId);
        $uiSettings = $this->resolveUiSettings($tenant->settings ?? []);

        return $this->success([
            'location_id' => $locationId,
            'scope' => $locationId ? 'location' : 'tenant',
            'audio_enabled' => (bool) ($settings['audio_enabled'] ?? false),
            'announcement_template' => (string) ($settings['announcement_template'] ?? $this->defaultTemplate()),
            ...$uiSettings,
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
            'screen_title' => ['nullable', 'string', 'max:120'],
            'screen_subtitle' => ['nullable', 'string', 'max:255'],
            'template' => ['nullable', Rule::in(['CLASSIC', 'FOCUS', 'FORMAL', 'BROADCAST'])],
            'logo_image_url' => ['nullable', 'string', 'max:500'],
            'banner_image_url' => ['nullable', 'string', 'max:500'],
            'background_image_url' => ['nullable', 'string', 'max:500'],
            'primary_color' => ['nullable', 'regex:/^#[A-Fa-f0-9]{6}$/'],
            'accent_color' => ['nullable', 'regex:/^#[A-Fa-f0-9]{6}$/'],
            'footer_text' => ['nullable', 'string', 'max:255'],
            'show_clock' => ['nullable', 'boolean'],
            'show_recent_calls' => ['nullable', 'boolean'],
            'show_status_panel' => ['nullable', 'boolean'],
            'show_powered_by' => ['nullable', 'boolean'],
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

        $existingUi = $this->resolveUiSettings($settings);

        data_set($settings, 'display.ui', [
            'screen_title' => trim((string) ($payload['screen_title'] ?? $existingUi['screen_title'])),
            'screen_subtitle' => trim((string) ($payload['screen_subtitle'] ?? $existingUi['screen_subtitle'])),
            'template' => (string) ($payload['template'] ?? $existingUi['template']),
            'logo_image_url' => trim((string) ($payload['logo_image_url'] ?? $existingUi['logo_image_url'])),
            'banner_image_url' => trim((string) ($payload['banner_image_url'] ?? $existingUi['banner_image_url'])),
            'background_image_url' => trim((string) ($payload['background_image_url'] ?? $existingUi['background_image_url'])),
            'primary_color' => (string) ($payload['primary_color'] ?? $existingUi['primary_color']),
            'accent_color' => (string) ($payload['accent_color'] ?? $existingUi['accent_color']),
            'footer_text' => trim((string) ($payload['footer_text'] ?? $existingUi['footer_text'])),
            'show_clock' => (bool) ($payload['show_clock'] ?? $existingUi['show_clock']),
            'show_recent_calls' => (bool) ($payload['show_recent_calls'] ?? $existingUi['show_recent_calls']),
            'show_status_panel' => (bool) ($payload['show_status_panel'] ?? $existingUi['show_status_panel']),
            'show_powered_by' => (bool) ($payload['show_powered_by'] ?? $existingUi['show_powered_by']),
        ]);

        $tenant->forceFill([
            'settings' => $settings,
        ])->save();

        return $this->success([
            'location_id' => $locationId,
            'scope' => $locationId ? 'location' : 'tenant',
            'audio_enabled' => (bool) $announcementSettings['audio_enabled'],
            'announcement_template' => (string) $announcementSettings['announcement_template'],
            ...$this->resolveUiSettings($settings),
        ], 'Display settings updated.');
    }

    public function uploadAsset(Request $request): JsonResponse
    {
        $payload = $request->validate([
            'asset_type' => ['required', Rule::in(['logo', 'banner', 'background'])],
            'file' => ['required', 'image', 'max:4096'],
        ]);

        $tenant = $this->findTenant($request);
        $settings = $tenant->settings ?? [];
        $assetKey = match ($payload['asset_type']) {
            'logo' => 'display.ui.logo_image_url',
            'banner' => 'display.ui.banner_image_url',
            default => 'display.ui.background_image_url',
        };
        $previousAssetUrl = data_get($settings, $assetKey);
        $directory = "display/{$tenant->id}";
        $extension = $request->file('file')->guessExtension() ?: $request->file('file')->extension() ?: 'jpg';
        $filename = sprintf(
            '%s-%s.%s',
            $payload['asset_type'],
            Str::lower(Str::random(12)),
            Str::lower($extension)
        );

        $path = $request->file('file')->storeAs($directory, $filename, 'public');
        $assetUrl = Storage::disk('public')->url($path);

        data_set($settings, $assetKey, $assetUrl);

        $tenant->forceFill([
            'settings' => $settings,
        ])->save();

        $this->deleteManagedAsset($tenant, $previousAssetUrl);

        return $this->success([
            'asset_type' => $payload['asset_type'],
            'asset_url' => $assetUrl,
            'settings' => [
                'location_id' => null,
                'scope' => 'tenant',
                'audio_enabled' => (bool) data_get($settings, 'display.announcement.audio_enabled', false),
                'announcement_template' => (string) data_get($settings, 'display.announcement.announcement_template', $this->defaultTemplate()),
                ...$this->resolveUiSettings($tenant->fresh()->settings ?? []),
            ],
        ], 'Display asset uploaded.');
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

    private function resolveUiSettings(array $settings): array
    {
        $ui = data_get($settings, 'display.ui', []);

        return [
            'screen_title' => (string) ($ui['screen_title'] ?? 'Layar Panggilan'),
            'screen_subtitle' => (string) ($ui['screen_subtitle'] ?? 'Pantau antrean yang sedang dipanggil secara realtime.'),
            'template' => (string) ($ui['template'] ?? 'CLASSIC'),
            'logo_image_url' => (string) ($ui['logo_image_url'] ?? ''),
            'banner_image_url' => (string) ($ui['banner_image_url'] ?? ''),
            'background_image_url' => (string) ($ui['background_image_url'] ?? ''),
            'primary_color' => (string) ($ui['primary_color'] ?? '#0F172A'),
            'accent_color' => (string) ($ui['accent_color'] ?? '#22C55E'),
            'footer_text' => (string) ($ui['footer_text'] ?? ''),
            'show_clock' => (bool) ($ui['show_clock'] ?? true),
            'show_recent_calls' => (bool) ($ui['show_recent_calls'] ?? true),
            'show_status_panel' => (bool) ($ui['show_status_panel'] ?? true),
            'show_powered_by' => (bool) ($ui['show_powered_by'] ?? false),
        ];
    }

    private function deleteManagedAsset(Tenant $tenant, mixed $assetUrl): void
    {
        if (! is_string($assetUrl) || trim($assetUrl) === '') {
            return;
        }

        $storageBasePath = parse_url(Storage::disk('public')->url(''), PHP_URL_PATH);
        $assetPath = parse_url($assetUrl, PHP_URL_PATH);

        if (! is_string($storageBasePath) || ! is_string($assetPath) || ! str_starts_with($assetPath, $storageBasePath)) {
            return;
        }

        $relativePath = ltrim(substr($assetPath, strlen($storageBasePath)), '/');

        if ($relativePath === '' || ! str_starts_with($relativePath, "display/{$tenant->id}/")) {
            return;
        }

        if (Storage::disk('public')->exists($relativePath)) {
            Storage::disk('public')->delete($relativePath);
        }
    }
}
