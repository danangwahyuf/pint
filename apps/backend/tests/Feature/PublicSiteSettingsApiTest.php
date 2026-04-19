<?php

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PublicSiteSettingsApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_site_settings_show_returns_defaults_and_configured_values(): void
    {
        $tenant = Tenant::query()->create([
            'code' => 'public-brand',
            'name' => 'Public Brand Tenant',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
            'contact_phone' => '08123456789',
            'settings' => [
                'public_site' => [
                    'template' => 'BANNER',
                    'title' => 'Layanan Online',
                    'primary_color' => '#112233',
                ],
            ],
        ]);

        $this->withHeaders([
            'X-Tenant-Code' => $tenant->code,
        ])->getJson('/api/public-site/settings')
            ->assertOk()
            ->assertJsonPath('data.tenant_id', $tenant->id)
            ->assertJsonPath('data.template', 'BANNER')
            ->assertJsonPath('data.title', 'Layanan Online')
            ->assertJsonPath('data.primary_color', '#112233')
            ->assertJsonPath('data.contact_phone', '08123456789')
            ->assertJsonPath('data.subtitle', 'Pilih tanggal kunjungan dan layanan yang tersedia.');
    }

    public function test_tenant_admin_can_update_public_site_settings(): void
    {
        $tenant = Tenant::query()->create([
            'code' => 'public-admin',
            'name' => 'Public Admin Tenant',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
        ]);

        $admin = User::query()->create([
            'tenant_id' => $tenant->id,
            'name' => 'Tenant Admin',
            'email' => 'public.site.admin@example.test',
            'password' => Hash::make('password'),
            'role' => 'TENANT_ADMIN',
            'status' => 'ACTIVE',
        ]);

        $token = $this->loginToken($admin->email);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->putJson('/api/public-site/settings', [
            'template' => 'FORMAL',
            'title' => 'Pelayanan Publik Demo',
            'subtitle' => 'Silakan pilih layanan yang dibutuhkan.',
            'banner_image_url' => 'https://example.test/banner.jpg',
            'logo_image_url' => 'https://example.test/logo.png',
            'primary_color' => '#1D4ED8',
            'accent_color' => '#0F766E',
            'announcement' => 'Bawa identitas asli saat datang.',
            'requirements' => "KTP\nKode booking",
            'contact_label' => 'WhatsApp',
            'contact_phone' => '0812000000',
            'address' => 'Jl. Demo No. 1',
            'operational_info' => 'Senin - Jumat, 08.00 - 15.00',
        ])
            ->assertOk()
            ->assertJsonPath('data.template', 'FORMAL')
            ->assertJsonPath('data.title', 'Pelayanan Publik Demo')
            ->assertJsonPath('data.banner_image_url', 'https://example.test/banner.jpg')
            ->assertJsonPath('data.contact_label', 'WhatsApp');

        $tenant->refresh();

        $this->assertSame('FORMAL', data_get($tenant->settings, 'public_site.template'));
        $this->assertSame('Pelayanan Publik Demo', data_get($tenant->settings, 'public_site.title'));
        $this->assertSame('#1D4ED8', data_get($tenant->settings, 'public_site.primary_color'));
        $this->assertSame('https://example.test/banner.jpg', data_get($tenant->settings, 'public_site.banner_image_url'));
    }

    public function test_tenant_admin_can_upload_public_site_asset(): void
    {
        Storage::fake('public');

        $tenant = Tenant::query()->create([
            'code' => 'public-asset',
            'name' => 'Public Asset Tenant',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
        ]);

        $admin = User::query()->create([
            'tenant_id' => $tenant->id,
            'name' => 'Tenant Admin',
            'email' => 'public.asset.admin@example.test',
            'password' => Hash::make('password'),
            'role' => 'TENANT_ADMIN',
            'status' => 'ACTIVE',
        ]);

        $token = $this->loginToken($admin->email);

        $file = UploadedFile::fake()->createWithContent(
            'banner.png',
            base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jX8sAAAAASUVORK5CYII=')
        );

        $response = $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->post('/api/public-site/assets', [
            'asset_type' => 'banner',
            'file' => $file,
        ]);

        $response
            ->assertOk()
            ->assertJsonPath('data.asset_type', 'banner');

        $tenant->refresh();
        $assetUrl = data_get($tenant->settings, 'public_site.banner_image_url');

        $this->assertNotNull($assetUrl);
        $this->assertStringContainsString('/storage/public-sites/'.$tenant->id.'/', $assetUrl);

        $storedPath = ltrim((string) parse_url($assetUrl, PHP_URL_PATH), '/');
        $storedPath = preg_replace('#^storage/#', '', $storedPath);

        Storage::disk('public')->assertExists($storedPath);
    }

    public function test_replacing_uploaded_asset_removes_old_file(): void
    {
        Storage::fake('public');

        $tenant = Tenant::query()->create([
            'code' => 'public-replace',
            'name' => 'Public Replace Tenant',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
        ]);

        $admin = User::query()->create([
            'tenant_id' => $tenant->id,
            'name' => 'Tenant Admin',
            'email' => 'public.replace.admin@example.test',
            'password' => Hash::make('password'),
            'role' => 'TENANT_ADMIN',
            'status' => 'ACTIVE',
        ]);

        $token = $this->loginToken($admin->email);

        $firstUpload = $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->post('/api/public-site/assets', [
            'asset_type' => 'banner',
            'file' => UploadedFile::fake()->createWithContent(
                'banner-one.png',
                base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jX8sAAAAASUVORK5CYII=')
            ),
        ]);

        $firstUpload->assertOk();
        $firstUrl = (string) $firstUpload->json('data.asset_url');
        $firstPath = $this->publicDiskPathFromUrl($firstUrl);

        $secondUpload = $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->post('/api/public-site/assets', [
            'asset_type' => 'banner',
            'file' => UploadedFile::fake()->createWithContent(
                'banner-two.png',
                base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jX8sAAAAASUVORK5CYII=')
            ),
        ]);

        $secondUpload->assertOk();
        $secondUrl = (string) $secondUpload->json('data.asset_url');
        $secondPath = $this->publicDiskPathFromUrl($secondUrl);

        Storage::disk('public')->assertMissing($firstPath);
        Storage::disk('public')->assertExists($secondPath);
    }

    public function test_clearing_uploaded_asset_via_settings_update_removes_local_file(): void
    {
        Storage::fake('public');

        $tenant = Tenant::query()->create([
            'code' => 'public-clear',
            'name' => 'Public Clear Tenant',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
        ]);

        $path = 'public-sites/'.$tenant->id.'/banner-existing.png';
        Storage::disk('public')->put($path, 'banner');
        $existingUrl = Storage::disk('public')->url($path);

        $tenant->forceFill([
            'settings' => [
                'public_site' => [
                    'banner_image_url' => $existingUrl,
                ],
            ],
        ])->save();

        $admin = User::query()->create([
            'tenant_id' => $tenant->id,
            'name' => 'Tenant Admin',
            'email' => 'public.clear.admin@example.test',
            'password' => Hash::make('password'),
            'role' => 'TENANT_ADMIN',
            'status' => 'ACTIVE',
        ]);

        $token = $this->loginToken($admin->email);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->putJson('/api/public-site/settings', [
            'template' => 'MINIMAL',
            'title' => 'Tenant',
            'subtitle' => null,
            'banner_image_url' => null,
            'logo_image_url' => null,
            'primary_color' => '#2563EB',
            'accent_color' => '#0EA5E9',
            'announcement' => null,
            'requirements' => null,
            'contact_label' => 'Kontak',
            'contact_phone' => null,
            'address' => null,
            'operational_info' => null,
        ])->assertOk();

        Storage::disk('public')->assertMissing($path);
    }

    private function loginToken(string $email): string
    {
        $response = $this->postJson('/api/auth/login', [
            'email' => $email,
            'password' => 'password',
        ]);

        $response->assertOk();

        return $response->json('data.access_token');
    }

    private function publicDiskPathFromUrl(string $assetUrl): string
    {
        $storedPath = ltrim((string) parse_url($assetUrl, PHP_URL_PATH), '/');

        return (string) preg_replace('#^storage/#', '', $storedPath);
    }
}
