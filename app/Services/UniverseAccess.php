<?php

namespace App\Services;

use App\Models\User;

class UniverseAccess
{
    /** @var array<int, array> Light per user, memoized for this instance */
    private array $lightCache = [];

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
     * Title / description / index flag for the <head> of a universe page.
     * Rendered server-side by app.blade.php so crawlers and link previews get
     * page-specific tags without running JavaScript.
     * Call with no arguments for the /dashboard (universe) view.
     *
     * @return array{title:string, description:string, index:bool}
     */
    public function seo(?string $galaxy = null, ?string $system = null, ?string $node = null, bool $index = true): array
    {
        $pretty = fn (string $seg) => ucwords(str_replace('-', ' ', $seg));
        $brand  = 'Lightverse, a reputation-based 3D universe where you earn Light';

        if ($galaxy === null) {
            return [
                'title'       => 'Explore the Universe',
                'description' => "Fly through the galaxies of {$brand}.",
                'index'       => $index,
            ];
        }

        $g = config("universe_access.galaxies.{$galaxy}") ?? [];
        $s = $system ? ($g['systems'][$system] ?? []) : [];
        $n = ($system && $node) ? ($s['nodes'][$node] ?? []) : [];

        $galaxyTitle = $g['title'] ?? $pretty($galaxy);

        if ($node) {
            $nodeTitle   = $n['title'] ?? $pretty($node);
            $systemTitle = $s['title'] ?? $pretty((string) $system);

            return [
                'title'       => "{$nodeTitle} · {$galaxyTitle}",
                'description' => $n['description']
                    ?? "{$nodeTitle} in {$systemTitle}, part of the {$galaxyTitle} galaxy of {$brand}.",
                'index'       => $index,
            ];
        }

        if ($system) {
            $systemTitle = $s['title'] ?? $pretty($system);

            return [
                'title'       => "{$systemTitle} · {$galaxyTitle}",
                'description' => $s['description']
                    ?? "Explore {$systemTitle} in the {$galaxyTitle} galaxy of {$brand}.",
                'index'       => $index,
            ];
        }

        return [
            'title'       => $galaxyTitle,
            'description' => $g['description'] ?? "Explore {$galaxyTitle}, a galaxy of {$brand}.",
            'index'       => $index,
        ];
    }

    /**
     * Lock state of every galaxy / system / node for this visitor, for the 3D UI.
     * Keyed by URL segment:
     *   [galaxy => ['locked'=>bool, 'requires'=>'auth', 'systems'=>[
     *       system => ['locked'=>..., 'requires'=>..., 'nodes'=>[
     *           node => ['locked'=>..., 'requires'=>...]]]]]]
     * 'locked' means the visitor cannot VIEW it. This is for presentation only;
     * the server still enforces access in DashboardController::gate().
     */
    public function states(?User $user): array
    {
        $out = [];

        foreach (config('universe_access.galaxies') as $g => $gConf) {
            $out[$g] = $this->state($user, $this->resolve($g)) + ['systems' => []];

            foreach (($gConf['systems'] ?? []) as $s => $sConf) {
                $out[$g]['systems'][$s] = $this->state($user, $this->resolve($g, $s)) + ['nodes' => []];

                foreach (array_keys($sConf['nodes'] ?? []) as $n) {
                    $out[$g]['systems'][$s]['nodes'][$n] = $this->state($user, $this->resolve($g, $s, $n));
                }
            }
        }

        return $out;
    }

    private function state(?User $user, array $rules): array
    {
        return [
            'locked'   => !$this->meets($user, $rules['view']),
            'requires' => $rules['view'],
        ];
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
            $this->lightCache[$user->id] ??= app(LightService::class)->calculateUser($user);

            return ($this->lightCache[$user->id]['total'] ?? 0) >= $needed;
        }

        return false; // unknown requirement -> fail closed
    }
}