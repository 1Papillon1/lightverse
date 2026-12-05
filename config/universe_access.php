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
 * Optional SEO keys on any galaxy/system/node: 'title', 'description'
 * (fallback: generated from the URL segments).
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
            'title'       => 'Lumina Archives',
            'description' => 'The cosmic library of Lightverse: learn what Light is, how to earn it and how the Light economy works.',
            'access'      => ['view' => 'auth'],   // guests see it as a locked hologram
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
            'title'       => 'Identity Nebula',
            'description' => 'Your Light signature: profile, achievements, badges and your Luminance ranking in Lightverse.',
            // Whole galaxy is personal data: guests see it as a locked "hologram".
            // Every system/node below inherits view: auth unless it overrides it.
            'access'  => ['view' => 'auth'],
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
                    'ranking' => [],   // inherits view: auth from the galaxy. For a public
                                       // leaderboard, set ['access' => ['view' => 'public']]
                                       // AND make it reachable some other way.
                ]],
            ],
        ],

        'forge' => [
            'title'       => 'The Forge',
            'description' => 'Where Light takes form: the Light Generator and Build Area where reputation becomes creation.',
            'access'      => ['view' => 'auth'],   // guests see it as a locked hologram
            'systems' => [
                'light-generator' => ['nodes' => [
                    'generator-guide' => [],
                    'build-area'      => [],
                ]],
            ],
        ],

        'signal' => [
            'title'       => 'The Signal',
            'description' => 'Transparent information from the world: live feeds on markets, science and world events.',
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
            'title'       => 'The Exchange',
            'description' => 'Where money becomes understood: financial literacy on money, banks, inflation, budgeting and compound interest.',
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
            'title'       => 'Art Galaxy',
            'description' => 'Build your digital world: create voxel buildings in Verse Forge and share them in the community Gallery.',
            'access'      => ['view' => 'auth'],   // guests see it as a locked hologram
            'systems' => [
                'digital-canvas' => ['nodes' => [
                    'verse-forge' => [],
                    'gallery'     => [],
                ]],
            ],
        ],

        'onchain-reach' => [
            'title'       => 'Onchain Reach',
            'description' => 'Blockchain infrastructure in Lightverse: a look at Robinhood Chain, Lightbridge and Snair.',
            'access'      => ['view' => 'auth'],   // guests see it as a locked hologram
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