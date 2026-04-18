<?php

namespace Database\Seeders;

use App\Models\Counter;
use App\Models\Location;
use App\Models\Service;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DemoFoundationSeeder extends Seeder
{
    public function run(): void
    {
        $tenant = Tenant::query()->updateOrCreate(
            ['code' => 'demo-city'],
            [
                'name' => 'Demo City Service Center',
                'status' => 'ACTIVE',
                'timezone' => 'Asia/Jakarta',
                'contact_email' => 'admin@demo-city.test',
                'contact_phone' => '021000000',
            ]
        );

        User::query()->updateOrCreate(
            ['email' => 'super.admin@demo.test'],
            [
                'tenant_id' => $tenant->id,
                'name' => 'Super Admin',
                'password' => Hash::make('password'),
                'role' => 'SUPER_ADMIN',
                'status' => 'ACTIVE',
            ]
        );

        $tenantAdmin = User::query()->updateOrCreate(
            ['email' => 'tenant.admin@demo.test'],
            [
                'tenant_id' => $tenant->id,
                'name' => 'Tenant Admin',
                'password' => Hash::make('password'),
                'role' => 'TENANT_ADMIN',
                'status' => 'ACTIVE',
            ]
        );

        $officerOne = User::query()->updateOrCreate(
            ['email' => 'officer.one@demo.test'],
            [
                'tenant_id' => $tenant->id,
                'name' => 'Officer One',
                'password' => Hash::make('password'),
                'role' => 'COUNTER_OFFICER',
                'status' => 'ACTIVE',
            ]
        );

        $officerTwo = User::query()->updateOrCreate(
            ['email' => 'officer.two@demo.test'],
            [
                'tenant_id' => $tenant->id,
                'name' => 'Officer Two',
                'password' => Hash::make('password'),
                'role' => 'COUNTER_OFFICER',
                'status' => 'ACTIVE',
            ]
        );

        User::query()->updateOrCreate(
            ['email' => 'display.operator@demo.test'],
            [
                'tenant_id' => $tenant->id,
                'name' => 'Display Operator',
                'password' => Hash::make('password'),
                'role' => 'DISPLAY_OPERATOR',
                'status' => 'ACTIVE',
            ]
        );

        $location = Location::query()->updateOrCreate(
            [
                'tenant_id' => $tenant->id,
                'code' => 'MALL-1',
            ],
            [
                'name' => 'Main Service Hall',
                'status' => 'ACTIVE',
                'timezone' => 'Asia/Jakarta',
                'address' => 'Jl. Demo No. 1',
                'contact_phone' => '021111111',
            ]
        );

        $serviceAdministration = Service::query()->updateOrCreate(
            [
                'tenant_id' => $tenant->id,
                'code' => 'ADM',
            ],
            [
                'location_id' => $location->id,
                'name' => 'Administrasi Kependudukan',
                'queue_mode' => 'HYBRID',
                'status' => 'ACTIVE',
                'queue_prefix' => 'A',
                'queue_number_padding' => 3,
                'daily_quota' => 150,
                'booking_quota' => 80,
                'onsite_quota' => 70,
                'estimated_service_minutes' => 10,
            ]
        );

        Service::query()->updateOrCreate(
            [
                'tenant_id' => $tenant->id,
                'code' => 'LIC',
            ],
            [
                'location_id' => $location->id,
                'name' => 'Perizinan',
                'queue_mode' => 'ONSITE',
                'status' => 'ACTIVE',
                'queue_prefix' => 'B',
                'queue_number_padding' => 3,
                'daily_quota' => 120,
                'booking_quota' => 0,
                'onsite_quota' => 120,
                'estimated_service_minutes' => 12,
            ]
        );

        Service::query()->updateOrCreate(
            [
                'tenant_id' => $tenant->id,
                'code' => 'CNS',
            ],
            [
                'location_id' => $location->id,
                'name' => 'Konsultasi',
                'queue_mode' => 'BOOKING',
                'status' => 'ACTIVE',
                'queue_prefix' => 'C',
                'queue_number_padding' => 3,
                'daily_quota' => 60,
                'booking_quota' => 60,
                'onsite_quota' => 0,
                'estimated_service_minutes' => 15,
            ]
        );

        Counter::query()->updateOrCreate(
            [
                'tenant_id' => $tenant->id,
                'location_id' => $location->id,
                'code' => 'LKT-1',
            ],
            [
                'current_user_id' => $officerOne->id,
                'name' => 'Loket 1',
                'status' => 'ACTIVE',
                'is_active_for_calling' => true,
            ]
        );

        Counter::query()->updateOrCreate(
            [
                'tenant_id' => $tenant->id,
                'location_id' => $location->id,
                'code' => 'LKT-2',
            ],
            [
                'current_user_id' => $officerTwo->id,
                'name' => 'Loket 2',
                'status' => 'ACTIVE',
                'is_active_for_calling' => true,
            ]
        );
    }
}
