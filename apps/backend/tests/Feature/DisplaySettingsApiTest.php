<?php

namespace Tests\Feature;

use App\Models\Location;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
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
            ->assertJsonPath('data.announcement_template', 'Tenant template {queue_code}.');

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
        ])
            ->assertOk()
            ->assertJsonPath('data.scope', 'tenant')
            ->assertJsonPath('data.audio_enabled', true);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
        ])->putJson('/api/display/settings', [
            'location_id' => $location->id,
            'audio_enabled' => false,
            'announcement_template' => 'Location override {queue_code}.',
        ])
            ->assertOk()
            ->assertJsonPath('data.scope', 'location')
            ->assertJsonPath('data.location_id', $location->id)
            ->assertJsonPath('data.audio_enabled', false);

        $tenant->refresh();

        $this->assertTrue(data_get($tenant->settings, 'display.announcement.audio_enabled'));
        $this->assertSame('Tenant default {queue_code}.', data_get($tenant->settings, 'display.announcement.announcement_template'));
        $this->assertFalse(data_get($tenant->settings, 'display.announcement_by_location.'.$location->id.'.audio_enabled'));
        $this->assertSame('Location override {queue_code}.', data_get($tenant->settings, 'display.announcement_by_location.'.$location->id.'.announcement_template'));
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
