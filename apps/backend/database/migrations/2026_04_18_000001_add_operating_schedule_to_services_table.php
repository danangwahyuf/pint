<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('services', function (Blueprint $table): void {
            $table->time('open_time')->nullable()->after('estimated_service_minutes');
            $table->time('close_time')->nullable()->after('open_time');
            $table->json('closed_weekdays')->nullable()->after('close_time');
        });
    }

    public function down(): void
    {
        Schema::table('services', function (Blueprint $table): void {
            $table->dropColumn([
                'open_time',
                'close_time',
                'closed_weekdays',
            ]);
        });
    }
};
