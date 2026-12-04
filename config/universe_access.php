<?php

/**
 * Lightverse — universe access rules.
 *
 * Keyed by URL SEGMENT (what appears in /galaxy/{g}/{s}/{n}), not by the `id`
 * field in universe.js. Anything not listed here returns 404.
 *
 * Requirement strings:
 *   'public'    anyone, including guests
 *   'auth'      any logged-in user
 *   'light:N'   logged-in user with Total Light >= N
 * Unknown strings fail closed (nobody passes).
 *
 * Rules cascade:  defaults -> galaxy -> system -> node.
 * Set 'access' on any level; everything beneath it inherits it unless it
 * overrides it.
 *
 *   view      can the user open the page at all?
 *   interact  can the user act on the page (save, award Light, publish...)?
 *             The page still renders for view-only users; the frontend gets
 *             `access.canInteract` and decides what to show.
 */
return [

    // index: should search engines list this page? (only matters when view is public)
    'defaults' => ['view' => 'public', 'interact' => 'auth', 'index' => true],

    'galaxies' => [

        'lumina-archives' => [
            'systems' => [
                'light-codex' => ['nodes' => [
                    'what-is-light' => [],
                    'earning'       => [],
                    'economy'       => [],
                ]],
                'verse-lore' => ['nodes' => [
                    'origin'   => [],
                    'galaxies' => [],
                    'guide'    => [],
                ]],
                'proving-grounds' => ['nodes' => [
                    'light-trials' => [],   // awards Light -> interact: auth (default)
                    'signal-scan'  => [],
                ]],
            ],
        ],

        'identity' => [
            'systems' => [
                'light-signature' => ['nodes' => [
                    'profile'       => ['access' => ['view' => 'auth']],
                    'verifications' => ['access' => ['view' => 'auth']],
                    'notifications' => ['access' => ['view' => 'auth']],
                ]],
                'milestones' => ['nodes' => [
                    'achievements' => ['access' => ['view' => 'auth']],
                    'badges'       => ['access' => ['view' => 'auth']],
                ]],
                'luminance' => ['nodes' => [
                    'score'   => ['access' => ['view' => 'auth']],
                    'ranking' => [],                              // public leaderboard
                ]],
            ],
        ],

        'forge' => [
            'systems' => [
                'light-generator' => ['nodes' => [
                    'generator-guide' => [],
                    'build-area'      => [],   // visible to guests, actions need login
                ]],
            ],
        ],

        'signal' => [
            // Aggregated third-party headlines = thin/duplicate content for Google.
            // Public for visitors, but kept out of the sitemap and sent as noindex.
            // Remove this line if you want it indexed.
            'access'  => ['index' => false],
            'systems' => [
                'live-feed' => ['nodes' => [
                    'all-signals' => [],
                    'by-source'   => [],
                ]],
                'economics-pulse'  => ['nodes' => ['markets-crypto'    => []]],
                'knowledge-stream' => ['nodes' => ['science-tech'      => []]],
                'world-events'     => ['nodes' => ['politics-conflict' => []]],
            ],
        ],

        'exchange' => [
            'systems' => [
                'money-reality' => ['nodes' => [
                    'what-is-money'  => [],
                    'how-banks-work' => [],
                    'inflation'      => [],
                ]],
                'financial-freedom' => ['nodes' => [
                    'budgeting'         => [],
                    'compound-interest' => [],
                    'why-not-taught'    => [],
                ]],
            ],
        ],

        'art-galaxy' => [
            'systems' => [
                'digital-canvas' => ['nodes' => [
                    'verse-forge' => [],   // guests can look; saving/publishing needs login
                    'gallery'     => [],
                ]],
            ],
        ],

        'onchain-reach' => [
            'systems' => [
                'robinhood-chain' => ['nodes' => [
                    'chain-overview' => [],
                    'lightbridge'    => [],
                    'snair'          => [],
                ]],
            ],
        ],

        // Example of a Light-gated area (spec: "special areas at Light thresholds"):
        // 'some-galaxy' => ['access' => ['view' => 'light:1000'], 'systems' => [...]],
    ],
];