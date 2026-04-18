<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('services', function (Blueprint $table): void {
            $table->json('weekly_schedule')->nullable()->after('closed_weekdays');
        });

        DB::table('services')
            ->orderBy('id')
            ->get()
            ->each(function (object $service): void {
                $closedWeekdays = collect(json_decode((string) ($service->closed_weekdays ?? '[]'), true) ?? [])
                    ->map(fn ($value) => (int) $value)
                    ->all();

                $schedule = collect(range(0, 6))
                    ->map(function (int $weekday) use ($closedWeekdays, $service): array {
                        return [
                            'weekday' => $weekday,
                            'label' => match ($weekday) {
                                0 => 'Minggu',
                                1 => 'Senin',
                                2 => 'Selasa',
                                3 => 'Rabu',
                                4 => 'Kamis',
                                5 => 'Jumat',
                                6 => 'Sabtu',
                            },
                            'is_open' => ! in_array($weekday, $closedWeekdays, true),
                            'open_time' => $service->open_time ? substr((string) $service->open_time, 0, 5) : '08:00',
                            'close_time' => $service->close_time ? substr((string) $service->close_time, 0, 5) : '16:00',
                        ];
                    })
                    ->values()
                    ->all();

                DB::table('services')
                    ->where('id', $service->id)
                    ->update([
                        'weekly_schedule' => json_encode($schedule, JSON_UNESCAPED_UNICODE),
                    ]);
            });
    }

    public function down(): void
    {
        Schema::table('services', function (Blueprint $table): void {
            $table->dropColumn('weekly_schedule');
        });
    }
};
