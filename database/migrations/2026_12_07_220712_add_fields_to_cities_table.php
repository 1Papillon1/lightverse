<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cities', function (Blueprint $table) {
            $table->foreignId('user_id')->after('id')->constrained()->cascadeOnDelete();
            $table->string('planet_id', 64)->after('user_id');
            $table->json('data')->after('planet_id');   // list of placed buildings

            $table->unique(['user_id', 'planet_id']);
        });
    }

    public function down(): void
    {
        Schema::table('cities', function (Blueprint $table) {
            $table->dropForeign(['user_id']);
            $table->dropUnique(['user_id', 'planet_id']);
            $table->dropColumn(['user_id', 'planet_id', 'data']);
        });
    }
};