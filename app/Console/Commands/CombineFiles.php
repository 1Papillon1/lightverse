<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Symfony\Component\Finder\Finder;

/**
 * Combines the contents of all files in a folder into ONE .txt (or .docx) file.
 *
 * Save this file as:  app/Console/Commands/CombineFiles.php
 * (Laravel auto-discovers it, no registration needed.)
 *
 * USAGE
 *   php artisan files:combine
 *   php artisan files:combine --path=resources/js/components
 *   php artisan files:combine --path=app --output="C:\Users\You\Desktop\all-code.txt"
 *   php artisan files:combine --ext=js --ext=jsx
 *   php artisan files:combine --format=docx        (needs: composer require phpoffice/phpword)
 *
 * WHERE TO CHANGE THINGS
 *   - Default SOURCE folder  -> defaultSourceFolder()  (see "CHANGE THESE" below)
 *   - Default OUTPUT folder  -> defaultOutputFolder()
 *   - File types to include  -> $extensions
 *   - Folders to skip        -> $excludeDirs
 *   Or skip editing and just pass --path / --output when you run the command.
 */
class CombineFiles extends Command
{
    protected $signature = 'files:combine
        {--path= : Folder to read (relative to the project root, or absolute). Overrides the default}
        {--output= : Output file (relative to the project root, or absolute). Overrides the default}
        {--format=txt : Output format: txt or docx}
        {--ext=* : Only include these extensions, e.g. --ext=js --ext=jsx. Overrides the default list}';

    protected $description = 'Combine the contents of all files in a folder into a single txt (or docx) file';

    /*
    |--------------------------------------------------------------------------
    | 👇 CHANGE THESE
    |--------------------------------------------------------------------------
    */

    /** 📂 Folder to read from when you do NOT pass --path. */
    protected function defaultSourceFolder(): string
    {
        return base_path('resources/js');          // e.g. base_path('app'), base_path('routes') ...
    }

    /** 💾 Folder where the combined file is saved when you do NOT pass --output. */
    protected function defaultOutputFolder(): string
    {
        return resource_path('combined');   // = <project>/resources/combined
    }

    /** File types to include. */
    protected array $extensions = [
        'php', 'js', 'jsx', 'ts', 'tsx', 'css', 'scss', 'json', 'html', 'blade.php', 'md', 'txt', 'env.example',
    ];

    /** Folder names to skip (matched at any depth). */
    protected array $excludeDirs = [
        'node_modules', 'vendor', '.git', 'storage', 'build', 'dist', 'cache',
    ];

    /** Files bigger than this (in KB) are skipped. */
    protected int $maxFileSizeKb = 1024;

    /*
    |--------------------------------------------------------------------------
    | Command
    |--------------------------------------------------------------------------
    */

    public function handle(): int
    {
        $source = $this->resolvePath($this->option('path') ?: $this->defaultSourceFolder());

        if (! is_dir($source)) {
            $this->error("Source folder not found: {$source}");
            return self::FAILURE;
        }

        $format = strtolower($this->option('format') ?: 'txt');
        if (! in_array($format, ['txt', 'docx'], true)) {
            $this->error('Invalid --format. Use "txt" or "docx".');
            return self::FAILURE;
        }

        $output = $this->option('output')
            ? $this->resolvePath($this->option('output'))
            : rtrim($this->defaultOutputFolder(), '/\\') . DIRECTORY_SEPARATOR . 'combined_' . date('Ymd_His') . '.' . $format;

        $dir = dirname($output);
        if (! is_dir($dir) && ! mkdir($dir, 0777, true) && ! is_dir($dir)) {
            $this->error("Could not create output folder: {$dir}");
            return self::FAILURE;
        }

        $files = $this->collectFiles($source, $output);

        if (empty($files)) {
            $this->warn('No matching files found.');
            return self::SUCCESS;
        }

        $this->info('Reading ' . count($files) . " file(s) from: {$source}");

        $result = $format === 'docx'
            ? $this->writeDocx($output, $source, $files)
            : $this->writeTxt($output, $source, $files);

        if ($result === false) {
            return self::FAILURE;
        }

        $this->info("Done. Combined {$result['written']} file(s), skipped {$result['skipped']} (binary/unreadable).");
        $this->line("Saved to: {$output}");

        return self::SUCCESS;
    }

    /*
    |--------------------------------------------------------------------------
    | Helpers
    |--------------------------------------------------------------------------
    */

    /** @return \Symfony\Component\Finder\SplFileInfo[] */
    protected function collectFiles(string $source, string $output): array
    {
        $extensions = $this->option('ext') ?: $this->extensions;
        $extensions = array_map(fn ($e) => ltrim(strtolower($e), '.'), $extensions);

        $finder = Finder::create()
            ->files()
            ->in($source)
            ->ignoreDotFiles(false)
            ->ignoreVCS(true)
            ->exclude($this->excludeDirs)
            ->size("<= {$this->maxFileSizeKb}K")
            ->sortByName();

        if (! empty($extensions)) {
            $pattern = '/\.(' . implode('|', array_map(fn ($e) => preg_quote($e, '/'), $extensions)) . ')$/i';
            $finder->name($pattern);
        }

        $outputReal = realpath($output);

        return array_values(array_filter(
            iterator_to_array($finder, false),
            fn ($f) => $outputReal === false || $f->getRealPath() !== $outputReal
        ));
    }

    /** Yields [relativePath, content] and skips binary/unreadable files (yields null content). */
    protected function readFiles(array $files): \Generator
    {
        foreach ($files as $file) {
            $relative = str_replace('\\', '/', $file->getRelativePathname());
            $content  = @file_get_contents($file->getRealPath());

            if ($content === false || str_contains($content, "\0")) {
                yield [$relative, null];
                continue;
            }

            if (! mb_check_encoding($content, 'UTF-8')) {
                $content = mb_convert_encoding($content, 'UTF-8', 'Windows-1252');
            }

            yield [$relative, $content];
        }
    }

    protected function writeTxt(string $output, string $source, array $files): array|false
    {
        $h = @fopen($output, 'wb');
        if (! $h) {
            $this->error("Could not write to: {$output}");
            return false;
        }

        $line = str_repeat('=', 80);

        fwrite($h, "{$line}\n");
        fwrite($h, 'COMBINED FILES' . "\n");
        fwrite($h, 'Source:    ' . $source . "\n");
        fwrite($h, 'Generated: ' . date('Y-m-d H:i:s') . "\n");
        fwrite($h, 'Files:     ' . count($files) . "\n");
        fwrite($h, "{$line}\n\n");

        $written = 0;
        $skipped = 0;
        $bar = $this->output->createProgressBar(count($files));
        $bar->start();

        foreach ($this->readFiles($files) as [$relative, $content]) {
            $bar->advance();

            if ($content === null) {
                $skipped++;
                continue;
            }

            fwrite($h, "{$line}\n");
            fwrite($h, "FILE: {$relative}\n");
            fwrite($h, "{$line}\n");
            fwrite($h, rtrim($content) . "\n\n\n");
            $written++;
        }

        $bar->finish();
        $this->newLine();
        fclose($h);

        return compact('written', 'skipped');
    }

    protected function writeDocx(string $output, string $source, array $files): array|false
    {
        if (! class_exists(\PhpOffice\PhpWord\PhpWord::class)) {
            $this->error('PhpWord is not installed. Run: composer require phpoffice/phpword  (or use --format=txt)');
            return false;
        }

        \PhpOffice\PhpWord\Settings::setOutputEscapingEnabled(true);

        $word = new \PhpOffice\PhpWord\PhpWord();
        $word->addTitleStyle(1, ['bold' => true, 'size' => 14, 'name' => 'Calibri']);

        $section  = $word->addSection();
        $code     = ['name' => 'Consolas', 'size' => 9];
        $noSpace  = ['spaceBefore' => 0, 'spaceAfter' => 0];

        $section->addText('COMBINED FILES', ['bold' => true, 'size' => 18]);
        $section->addText('Source: ' . $source);
        $section->addText('Generated: ' . date('Y-m-d H:i:s'));
        $section->addText('Files: ' . count($files));

        $written = 0;
        $skipped = 0;
        $bar = $this->output->createProgressBar(count($files));
        $bar->start();

        foreach ($this->readFiles($files) as [$relative, $content]) {
            $bar->advance();

            if ($content === null) {
                $skipped++;
                continue;
            }

            $section->addPageBreak();
            $section->addTitle($relative, 1);

            foreach (preg_split('/\r\n|\r|\n/', $content) as $text) {
                // remove characters that are invalid in Word's XML
                $text = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', $text);
                $section->addText($text === '' ? ' ' : $text, $code, $noSpace);
            }

            $written++;
        }

        $bar->finish();
        $this->newLine();

        \PhpOffice\PhpWord\IOFactory::createWriter($word, 'Word2007')->save($output);

        return compact('written', 'skipped');
    }

    /** Relative paths are resolved from the Laravel project root. Absolute paths are used as-is. */
    protected function resolvePath(string $path): string
    {
        $isAbsolute = preg_match('#^([A-Za-z]:[\\\\/]|/|\\\\\\\\)#', $path) === 1;

        return $isAbsolute ? $path : base_path($path);
    }
}