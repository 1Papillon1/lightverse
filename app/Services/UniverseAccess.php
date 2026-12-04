<?php

namespace App\Services;

use App\Models\User;

class UniverseAccess
{
    /**
     * Resolve the effective rules for a path.
     * Returns null when the path does not exist in config/universe_access.php.
     *
     * @return array{view:string, interact:string}|null
     */
    public function resolve(string $galaxy, ?string $system = null, ?string $node = null): ?array
    {
        $rules = config('universe_access.defaults');

        $g = config("universe_access.galaxies.{$galaxy}");
        if ($g === null) return null;
        $rules = array_merge($rules, $g['access'] ?? []);
        if ($system === null) return $rules;

        $s = $g['systems'][$system] ?? null;
        if ($s === null) return null;
        $rules = array_merge($rules, $s['access'] ?? []);
        if ($node === null) return $rules;

        $n = $s['nodes'][$node] ?? null;
        if ($n === null) return null;

        return array_merge($rules, $n['access'] ?? []);
    }

    /**
     * URL paths that guests can see AND that should be listed in the sitemap.
     * Galaxies and nodes only: system pages are navigation scenes with no
     * standalone content, so they're left out to avoid thin pages.
     *
     * @return string[]
     */
    public function indexablePaths(): array
    {
        $paths = [];

        foreach (config('universe_access.galaxies') as $g => $gConf) {
            if ($this->indexable($this->resolve($g))) {
                $paths[] = "/galaxy/{$g}";
            }

            foreach (($gConf['systems'] ?? []) as $s => $sConf) {
                foreach (array_keys($sConf['nodes'] ?? []) as $n) {
                    if ($this->indexable($this->resolve($g, $s, $n))) {
                        $paths[] = "/galaxy/{$g}/{$s}/{$n}";
                    }
                }
            }
        }

        return $paths;
    }

    private function indexable(array $rules): bool
    {
        return $rules['view'] === 'public' && ($rules['index'] ?? true);
    }

    /**
     * Does this user (or guest, when null) satisfy a requirement string?
     */
    public function meets(?User $user, string $requirement): bool
    {
        if ($requirement === 'public') return true;
        if ($user === null) return false;
        if ($requirement === 'auth') return true;

        if (str_starts_with($requirement, 'light:')) {
            $needed = (int) substr($requirement, 6);

            // ASSUMPTION: calculateUser() returns an array with a 'total' key.
            // Adjust if LightService returns a different shape.
            $light = app(LightService::class)->calculateUser($user);

            return ($light['total'] ?? 0) >= $needed;
        }

        return false; // unknown requirement -> fail closed
    }
}