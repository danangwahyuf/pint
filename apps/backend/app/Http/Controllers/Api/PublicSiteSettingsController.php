<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Models\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class PublicSiteSettingsController extends Controller
{
    use ApiResponse;

    public function show(Request $request): JsonResponse
    {
        $tenant = $this->findTenant($request);

        return $this->success(
            $this->resolvePublicSiteSettings($tenant),
            'Public site settings retrieved.'
        );
    }

    public function update(Request $request): JsonResponse
    {
        $payload = $request->validate([
            'template' => ['required', Rule::in(['MINIMAL', 'BANNER', 'INFORMATION', 'FORMAL'])],
            'title' => ['nullable', 'string', 'max:120'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'banner_image_url' => ['nullable', 'url', 'max:2048'],
            'logo_image_url' => ['nullable', 'url', 'max:2048'],
            'primary_color' => ['nullable', 'regex:/^#[A-Fa-f0-9]{6}$/'],
            'accent_color' => ['nullable', 'regex:/^#[A-Fa-f0-9]{6}$/'],
            'announcement' => ['nullable', 'string', 'max:1000'],
            'requirements' => ['nullable', 'string', 'max:2000'],
            'contact_label' => ['nullable', 'string', 'max:80'],
            'contact_phone' => ['nullable', 'string', 'max:50'],
            'address' => ['nullable', 'string', 'max:255'],
            'operational_info' => ['nullable', 'string', 'max:255'],
            'show_powered_by' => ['nullable', 'boolean'],
        ]);

        $tenant = $this->findTenant($request);
        $settings = $tenant->settings ?? [];
        $previousBannerUrl = data_get($settings, 'public_site.banner_image_url');
        $previousLogoUrl = data_get($settings, 'public_site.logo_image_url');
        $nextBannerUrl = $this->nullableTrim($payload['banner_image_url'] ?? null);
        $nextLogoUrl = $this->nullableTrim($payload['logo_image_url'] ?? null);

        data_set($settings, 'public_site', [
            'template' => $payload['template'],
            'title' => $this->nullableTrim($payload['title'] ?? null),
            'subtitle' => $this->nullableTrim($payload['subtitle'] ?? null),
            'banner_image_url' => $nextBannerUrl,
            'logo_image_url' => $nextLogoUrl,
            'primary_color' => strtoupper((string) ($payload['primary_color'] ?? '#2563EB')),
            'accent_color' => strtoupper((string) ($payload['accent_color'] ?? '#0EA5E9')),
            'announcement' => $this->nullableTrim($payload['announcement'] ?? null),
            'requirements' => $this->nullableTrim($payload['requirements'] ?? null),
            'contact_label' => $this->nullableTrim($payload['contact_label'] ?? null),
            'contact_phone' => $this->nullableTrim($payload['contact_phone'] ?? null),
            'address' => $this->nullableTrim($payload['address'] ?? null),
            'operational_info' => $this->nullableTrim($payload['operational_info'] ?? null),
            'show_powered_by' => (bool) ($payload['show_powered_by'] ?? true),
        ]);

        $tenant->forceFill([
            'settings' => $settings,
        ])->save();

        if ($previousBannerUrl !== $nextBannerUrl) {
            $this->deleteManagedAsset($tenant, $previousBannerUrl);
        }

        if ($previousLogoUrl !== $nextLogoUrl) {
            $this->deleteManagedAsset($tenant, $previousLogoUrl);
        }

        return $this->success(
            $this->resolvePublicSiteSettings($tenant->fresh()),
            'Public site settings updated.'
        );
    }

    public function uploadAsset(Request $request): JsonResponse
    {
        $payload = $request->validate([
            'asset_type' => ['required', Rule::in(['banner', 'logo'])],
            'file' => ['required', 'image', 'max:4096'],
        ]);

        $tenant = $this->findTenant($request);
        $settings = $tenant->settings ?? [];
        $assetKey = $payload['asset_type'] === 'banner' ? 'public_site.banner_image_url' : 'public_site.logo_image_url';
        $previousAssetUrl = data_get($settings, $assetKey);
        $directory = "public-sites/{$tenant->id}";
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
            'settings' => $this->resolvePublicSiteSettings($tenant->fresh()),
        ], 'Public site asset uploaded.');
    }

    private function findTenant(Request $request): Tenant
    {
        return Tenant::query()->findOrFail($this->tenantId($request));
    }

    private function tenantId(Request $request): int
    {
        return (int) $request->attributes->get('tenant_id');
    }

    private function resolvePublicSiteSettings(Tenant $tenant): array
    {
        $configured = data_get($tenant->settings ?? [], 'public_site', []);
        $defaults = [
            'template' => 'MINIMAL',
            'title' => $tenant->name,
            'subtitle' => 'Pilih tanggal kunjungan dan layanan yang tersedia.',
            'banner_image_url' => null,
            'logo_image_url' => null,
            'primary_color' => '#2563EB',
            'accent_color' => '#0EA5E9',
            'announcement' => null,
            'requirements' => null,
            'contact_label' => 'Kontak',
            'contact_phone' => $tenant->contact_phone,
            'address' => null,
            'operational_info' => null,
            'show_powered_by' => true,
        ];

        $settings = array_merge($defaults, is_array($configured) ? $configured : []);

        return [
            'tenant_id' => $tenant->id,
            'tenant_code' => $tenant->code,
            'tenant_name' => $tenant->name,
            'template' => (string) $settings['template'],
            'title' => $settings['title'],
            'subtitle' => $settings['subtitle'],
            'banner_image_url' => $settings['banner_image_url'],
            'logo_image_url' => $settings['logo_image_url'],
            'primary_color' => strtoupper((string) $settings['primary_color']),
            'accent_color' => strtoupper((string) $settings['accent_color']),
            'announcement' => $settings['announcement'],
            'requirements' => $settings['requirements'],
            'contact_label' => $settings['contact_label'],
            'contact_phone' => $settings['contact_phone'],
            'address' => $settings['address'],
            'operational_info' => $settings['operational_info'],
            'show_powered_by' => (bool) $settings['show_powered_by'],
        ];
    }

    private function nullableTrim(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $trimmed = trim($value);

        return $trimmed === '' ? null : $trimmed;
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

        if ($relativePath === '' || ! str_starts_with($relativePath, "public-sites/{$tenant->id}/")) {
            return;
        }

        if (Storage::disk('public')->exists($relativePath)) {
            Storage::disk('public')->delete($relativePath);
        }
    }
}
