<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('counter_service', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('counter_id')->constrained('counters')->cascadeOnDelete();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['counter_id', 'service_id']);
            $table->index(['service_id', 'counter_id']);
        });

        $now = now();
        $rows = DB::table('counters')
            ->join('services', function ($join): void {
                $join->on('services.tenant_id', '=', 'counters.tenant_id')
                    ->on('services.location_id', '=', 'counters.location_id');
            })
            ->select('counters.id as counter_id', 'services.id as service_id')
            ->get()
            ->map(fn (object $row): array => [
                'counter_id' => $row->counter_id,
                'service_id' => $row->service_id,
                'created_at' => $now,
                'updated_at' => $now,
            ])
            ->all();

        if ($rows !== []) {
            DB::table('counter_service')->insert($rows);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('counter_service');
    }
};
