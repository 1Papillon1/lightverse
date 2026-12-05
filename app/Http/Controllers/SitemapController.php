<?php

namespace App\Http\Controllers;

use App\Services\UniverseAccess;
use Illuminate\Http\Response;

class SitemapController extends Controller
{
    public function index(UniverseAccess $access): Response
    {
        // Static pages + every public, indexable universe page.
        $paths = array_merge(
            ['/', '/dashboard', '/register', '/privacy-policy'],
            $access->indexablePaths(),
        );

        $urls = '';
        foreach (array_unique($paths) as $path) {
            $loc = htmlspecialchars(url($path), ENT_XML1 | ENT_QUOTES, 'UTF-8');
            $urls .= "  <url><loc>{$loc}</loc></url>\n";
        }

        $xml = '<?xml version="1.0" encoding="UTF-8"?>' . "\n"
             . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n"
             . $urls
             . '</urlset>' . "\n";

        return response($xml, 200)->header('Content-Type', 'application/xml');
    }
}