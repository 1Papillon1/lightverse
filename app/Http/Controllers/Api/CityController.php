<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\City;
use App\Models\Voxel;
use App\Services\LightService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CityController extends Controller
{
    // ── KEEP IN SYNC with resources/js/city/cityGrid.js ─────────────────────
    private const PLANETS    = ['verse-forge'];
    private const I_MIN      = -3;
    private const I_MAX      = 3;
    private const K_MIN      = 0;
    private const K_MAX      = 2;
    private const COSTS      = [4, 8, 12, 16, 20];          // cost per tier (index = tier - 1)
    private const ARCHETYPES = ['habitat', 'reactor', 'spire'];
    private const PALETTES   = ['cyan-void', 'magenta-nebula', 'solar-amber', 'ice-white', 'toxic-green', 'violet-dusk'];
    private const SLOTS      = ['BASE', 'WING', 'TOWER', 'CROWN', 'ACCENT'];
    private const VARIANTS   = ['auto', 'A', 'B', 'C', 'D'];
    // ────────────────────────────────────────────────────────────────────────

    public function __construct(private LightService $light)
    {
    }

    public function show(string $planetId)
    {
        $this->assertPlanet($planetId);
        $user = auth()->user();

        $city = City::where('user_id', $user->id)->where('planet_id', $planetId)->first();

        return response()->json($this->payload($user, $city?->data ?? []));
    }

    public function save(Request $request, string $planetId)
    {
        $this->assertPlanet($planetId);
        $user = auth()->user();

        $maxLots = (self::I_MAX - self::I_MIN + 1) * (self::K_MAX - self::K_MIN + 1);

        $validated = $request->validate([
            'data'                 => ['present', 'array', "max:{$maxLots}"],
            'data.*.i'             => ['required', 'integer', 'between:' . self::I_MIN . ',' . self::I_MAX],
            'data.*.k'             => ['required', 'integer', 'between:' . self::K_MIN . ',' . self::K_MAX],
            'data.*.rot'           => ['nullable', 'integer', 'between:0,3'],
            'data.*.variant'       => ['nullable', 'integer', 'between:0,100000'],
            'data.*.archetype'     => ['required', Rule::in(self::ARCHETYPES)],
            'data.*.seed'          => ['required', 'integer', 'between:0,4294967295'],
            'data.*.tier'          => ['required', 'integer', 'between:1,5'],
            'data.*.palette'       => ['required', Rule::in(self::PALETTES)],
            'data.*.selections'    => ['nullable', 'array'],
            'data.*.selections.*'  => [Rule::in(self::VARIANTS)],
        ]);

        // Whitelist: store only the fields we know, never raw client JSON.
        $clean = [];
        $lots  = [];
        $used  = 0;

        foreach ($validated['data'] as $b) {
            $lotKey = $b['i'] . '|' . $b['k'];
            if (isset($lots[$lotKey])) {
                return response()->json(['message' => 'Two buildings cannot share one lot.'], 422);
            }
            $lots[$lotKey] = true;

            $selections = [];
            foreach (self::SLOTS as $slot) {
                if (isset($b['selections'][$slot])) {
                    $selections[$slot] = $b['selections'][$slot];
                }
            }

            $used += self::COSTS[$b['tier'] - 1];

            $clean[] = [
                'i'          => (int) $b['i'],
                'k'          => (int) $b['k'],
                'rot'        => (int) ($b['rot'] ?? 0),
                'variant'    => (int) ($b['variant'] ?? 0),
                'archetype'  => $b['archetype'],
                'seed'       => (int) $b['seed'],
                'tier'       => (int) $b['tier'],
                'palette'    => $b['palette'],
                'selections' => $selections,
            ];
        }

        // Budget (from Light). A save that does not make the city more
        // expensive is always allowed, so Active Light expiring can never
        // trap a player in a city they can't edit or shrink.
        $existing     = City::where('user_id', $user->id)->where('planet_id', $planetId)->first();
        $existingUsed = $this->usedBudget($existing?->data ?? []);
        $budget       = $this->budget($user);

        if ($used > max($budget, $existingUsed)) {
            return response()->json([
                'message' => 'This city is over your budget.',
                'limit'   => $budget,
            ], 422);
        }

        $city = City::updateOrCreate(
            ['user_id' => $user->id, 'planet_id' => $planetId],
            ['data' => $clean]
        );

        return response()->json($this->payload($user, $city->data));
    }

    private function payload($user, array $data): array
    {
        return [
            'data'  => $data,
            'limit' => $this->budget($user),
            'costs' => self::COSTS,
            'seed'  => Voxel::seedForUser($user->id),
        ];
    }

    private function usedBudget(array $data): int
    {
        $used = 0;
        foreach ($data as $b) {
            $used += self::COSTS[($b['tier'] ?? 1) - 1] ?? 0;
        }

        return $used;
    }

    private function budget($user): int
    {
        // The ledger is the source of truth (same as VoxelController).
        $light = $this->light->calculateUser($user)['total'];

        return $light <= 200 ? 100 : 100 + (int) floor(($light - 200) / 5);
    }

    private function assertPlanet(string $planetId): void
    {
        abort_unless(in_array($planetId, self::PLANETS, true), 404);
    }
}