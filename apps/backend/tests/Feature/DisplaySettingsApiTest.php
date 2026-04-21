<?php

namespace Tests\Feature;

use App\Models\Location;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class DisplaySettingsApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_show_returns_tenant_defaults_and_location_override(): void
    {
        $tenant = Tenant::query()->create([
            'code' => 'display-tenant',
            'name' => 'Display Tenant',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
            'settings' => [
                'display' => [
                    'announcement' => [
                        'audio_enabled' => true,
                        'announcement_template' => 'Tenant template {queue_code}.',
                    ],
                    'announcement_by_location' => [
                        99 => [
                            'audio_enabled' => false,
                            'announcement_template' => 'Ignored template.',
                        ],
                    ],
                ],
            ],
        ]);

        $location = Location::query()->create([
            'tenant_id' => $tenant->id,
            'code' => 'MAIN',
            'name' => 'Main Hall',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
        ]);

        $tenant->forceFill([
            'settings' => [
                'display' => [
                    'announcement' => [
                        'audio_enabled' => true,
                        'announcement_template' => 'Tenant template {queue_code}.',
                    ],
                    'announcement_by_location' => [
                        $location->id => [
                            'audio_enabled' => false,
                            'announcement_template' => 'Location template {queue_code}.',
                        ],
                    ],
                ],
            ],
        ])->save();

        $this->withHeaders([
            'X-Tenant-Id' => (string) $tenant->id,
        ])->getJson('/api/display/settings')
            ->assertOk()
            ->assertJsonPath('data.scope', 'tenant')
            ->assertJsonPath('data.audio_enabled', true)
            ->assertJsonPath('data.announcement_template', 'Tenant template {queue_code}.')
            ->assertJsonPath('data.template', 'CLASSIC');

        $this->withHeaders([
            'X-Tenant-Id' => (string) $tenant->id,
        ])->getJson('/api/display/settings?location_id='.$location->id)
            ->assertOk()
            ->assertJsonPath('data.scope', 'location')
            ->assertJsonPath('data.location_id', $location->id)
            ->assertJsonPath('data.audio_enabled', false)
            ->assertJsonPath('data.announcement_template', 'Location template {queue_code}.');
    }

    public function test_admin_can_update_tenant_and_location_display_settings(): void
    {
        $tenant = Tenant::query()->create([
            'code' => 'display-admin-tenant',
            'name' => 'Display Admin Tenant',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
        ]);

        $location = Location::query()->create([
            'tenant_id' => $tenant->id,
            'code' => 'MAIN',
            'name' => 'Main Hall',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
        ]);

        $admin = User::query()->create([
            'tenant_id' => $tenant->id,
            'name' => 'Tenant Admin',
            'email' => 'display.admin@example.test',
            'password' => Hash::make('password'),
            'role' => 'TENANT_ADMIN',
            'status' => 'ACTIVE',
        ]);

        $token = $this->loginToken($admin->email);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->putJson('/api/display/settings', [
            'audio_enabled' => true,
            'announcement_template' => 'Tenant default {queue_code}.',
            'template' => 'FORMAL',
        ])
            ->assertOk()
            ->assertJsonPath('data.scope', 'tenant')
            ->assertJsonPath('data.audio_enabled', true)
            ->assertJsonPath('data.template', 'FORMAL');

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->putJson('/api/display/settings', [
            'location_id' => $location->id,
            'audio_enabled' => false,
            'announcement_template' => 'Location override {queue_code}.',
            'template' => 'BROADCAST',
        ])
            ->assertOk()
            ->assertJsonPath('data.scope', 'location')
            ->assertJsonPath('data.location_id', $location->id)
            ->assertJsonPath('data.audio_enabled', false)
            ->assertJsonPath('data.template', 'BROADCAST');

        $tenant->refresh();

        $this->assertTrue(data_get($tenant->settings, 'display.announcement.audio_enabled'));
        $this->assertSame('Tenant default {queue_code}.', data_get($tenant->settings, 'display.announcement.announcement_template'));
        $this->assertSame('BROADCAST', data_get($tenant->settings, 'display.ui.template'));
        $this->assertFalse(data_get($tenant->settings, 'display.announcement_by_location.'.$location->id.'.audio_enabled'));
        $this->assertSame('Location override {queue_code}.', data_get($tenant->settings, 'display.announcement_by_location.'.$location->id.'.announcement_template'));
    }

    public function test_admin_can_upload_display_asset(): void
    {
        Storage::fake('public');

        $tenant = Tenant::query()->create([
            'code' => 'display-asset-tenant',
            'name' => 'Display Asset Tenant',
            'status' => 'ACTIVE',
            'timezone' => 'Asia/Jakarta',
        ]);

        $admin = User::query()->create([
            'tenant_id' => $tenant->id,
            'name' => 'Tenant Admin',
            'email' => 'display.asset.admin@example.test',
            'password' => Hash::make('password'),
            'role' => 'TENANT_ADMIN',
            'status' => 'ACTIVE',
        ]);

        $token = $this->loginToken($admin->email);

        $file = UploadedFile::fake()->createWithContent(
            'display-banner.png',
            base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jX8sAAAAASUVORK5CYII=')
        );

        $response = $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->post('/api/display/assets', [
            'asset_type' => 'banner',
            'file' => $file,
        ]);

        $response
            ->assertOk()
            ->assertJsonPath('data.asset_type', 'banner');

        $tenant->refresh();
        $assetUrl = data_get($tenant->settings, 'display.ui.banner_image_url');

        $this->assertNotNull($assetUrl);
        $this->assertStringContainsString('/storage/display/'.$tenant->id.'/', $assetUrl);

        $storedPath = ltrim((string) parse_url($assetUrl, PHP_URL_PATH), '/');
        $storedPath = preg_replace('#^storage/#', '', $storedPath);

        Storage::disk('public')->assertExists($storedPath);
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
}
