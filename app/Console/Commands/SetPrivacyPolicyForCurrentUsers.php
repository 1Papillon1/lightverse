<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class SetPrivacyPolicyForCurrentUsers extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'app:set-privacy-policy-for-current-users
        {--policy-version=legacy : Value stored in privacy_policy_version}
        {--dry-run : Only show how many users would change}
        {--force : Skip the confirmation prompt}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Set privacy_accepted_at (now) and privacy_policy_version for existing users who have no privacy record yet';

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $version = (string) $this->option('policy-version');

        $count = DB::table('users')->whereNull('privacy_accepted_at')->count();

        if ($count === 0) {
            $this->info('Nothing to do: every user already has a privacy policy record.');

            return self::SUCCESS;
        }

        $this->line("Users without a privacy record: {$count}");

        if ($this->option('dry-run')) {
            $this->comment('Dry run: no changes made.');

            return self::SUCCESS;
        }

        if (! $this->option('force')
            && ! $this->confirm("Set privacy_accepted_at = now and privacy_policy_version = '{$version}' for {$count} user(s)?")) {
            $this->warn('Cancelled.');

            return self::FAILURE;
        }

        // Query builder (not Eloquent): leaves updated_at untouched and only
        // ever fills users that have no record, so re-running is safe.
        $updated = DB::table('users')
            ->whereNull('privacy_accepted_at')
            ->update([
                'privacy_accepted_at'    => now(),
                'privacy_policy_version' => $version,
            ]);

        $this->info("Updated {$updated} user(s).");

        return self::SUCCESS;
    }
}
