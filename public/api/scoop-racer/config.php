<?php
/**
 * ANSTAT x SCOOPFUL — Secure Server-Side Database & Secret Config Loader
 *
 * Canonical Internal Format:
 *   - db_host
 *   - db_port
 *   - db_name
 *   - db_user
 *   - db_pass
 *   - hmac_secret
 *   - admin_setup_token
 *
 * Supported Input Keys (case-insensitive normalization layer):
 *   - Uppercase Hostinger / env style: DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASS,
 *     SCOOP_RACER_HMAC_SECRET, SCOOP_RACER_ADMIN_SETUP_TOKEN
 *   - Canonical lowercase style: db_host, db_port, db_name, db_user, db_pass,
 *     hmac_secret, admin_setup_token
 *   - MySQL env aliases: MYSQL_HOST, MYSQL_PORT, MYSQL_DATABASE, MYSQL_USER, MYSQL_PASSWORD
 *
 * Shared loader used by ALL Scoop Racer PHP endpoints via _bootstrap.php and database.php.
 */

declare(strict_types=1);

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'config.php') {
    http_response_code(403);
    exit;
}

define('SR_PRODUCTION_CONFIG_PATH', '/home/u922874079/private/scoop-racer/scoop-racer.config.php');

/**
 * Normalize an arbitrary associative config array into the single canonical lowercase format.
 * Preserves DB_HOST / DB_PORT / DB_NAME / DB_USER / DB_PASS without silent localhost substitution.
 */
function srNormalizeConfigArray(array $rawConfig): array
{
    $lowered = array_change_key_case($rawConfig, CASE_LOWER);

    $aliasMap = [
        'db_host' => ['db_host', 'mysql_host'],
        'db_port' => ['db_port', 'mysql_port'],
        'db_name' => ['db_name', 'mysql_database'],
        'db_user' => ['db_user', 'mysql_user'],
        'db_pass' => ['db_pass', 'mysql_password'],
        'hmac_secret' => ['hmac_secret', 'scoop_racer_hmac_secret'],
        'admin_setup_token' => ['admin_setup_token', 'scoop_racer_admin_setup_token'],
    ];

    $normalized = [];
    foreach ($aliasMap as $canonicalKey => $aliases) {
        $value = '';
        foreach ($aliases as $alias) {
            if (array_key_exists($alias, $lowered) && $lowered[$alias] !== null) {
                $candidateVal = (string)$lowered[$alias];
                $trimmed = trim($candidateVal);
                if ($trimmed !== '') {
                    $value = ($canonicalKey === 'db_pass') ? $candidateVal : $trimmed;
                    break;
                }
            }
        }
        $normalized[$canonicalKey] = $value;
    }

    if ($normalized['db_port'] === '' || !preg_match('/^\d{1,5}$/', $normalized['db_port'])) {
        $normalized['db_port'] = '3306';
    }

    return $normalized;
}

function srResolveConfig(): array
{
    static $resolved = null;
    if ($resolved !== null) {
        return $resolved;
    }

    $aboveWebRoot = dirname(__DIR__, 3);
    $fourUp = dirname(__DIR__, 4);
    $fiveUp = dirname(__DIR__, 5);

    $envConfigPath = trim((string)(getenv('SCOOP_RACER_CONFIG_PATH') ?: $_ENV['SCOOP_RACER_CONFIG_PATH'] ?? $_SERVER['SCOOP_RACER_CONFIG_PATH'] ?? ''));

    $candidateFiles = array_values(array_unique(array_filter([
        $envConfigPath !== '' ? $envConfigPath : null,
        SR_PRODUCTION_CONFIG_PATH,
        $aboveWebRoot . '/private/scoop-racer/scoop-racer.config.php',
        $fourUp . '/private/scoop-racer/scoop-racer.config.php',
        $fiveUp . '/private/scoop-racer/scoop-racer.config.php',
        $aboveWebRoot . '/scoop-racer.config.php',
        $aboveWebRoot . '/scoop-racer-config.php',
        $aboveWebRoot . '/config/scoop-racer.config.php',
        $aboveWebRoot . '/config/scoop-racer-config.php',
        $fourUp . '/scoop-racer.config.php',
        $fourUp . '/scoop-racer-config.php',
        __DIR__ . '/config.local.php',
    ])));

    $fileConfig = [];
    $loadedConfigPath = null;
    $checkedPaths = [];
    $openBasedirBlocked = false;

    foreach ($candidateFiles as $candidate) {
        $checkedPaths[] = $candidate;
        if (function_exists('error_clear_last')) {
            error_clear_last();
        }
        $exists = @is_file($candidate);
        if (!$exists) {
            $lastErr = error_get_last();
            if (is_array($lastErr) && stripos((string)($lastErr['message'] ?? ''), 'open_basedir') !== false) {
                $openBasedirBlocked = true;
                error_log(sprintf(
                    '[ANSTAT Scoop Racer Config] category=open_basedir_restricted path="%s" open_basedir="%s"',
                    $candidate,
                    (string)ini_get('open_basedir')
                ));
            }
            continue;
        }
        if (!@is_readable($candidate)) {
            error_log('[ANSTAT Scoop Racer Config] category=config_unreadable path="' . $candidate . '"');
            continue;
        }
        try {
            $loaded = require $candidate;
        } catch (Throwable $e) {
            error_log('[ANSTAT Scoop Racer Config] category=config_parse_error path="' . $candidate . '"');
            continue;
        }
        if (!is_array($loaded)) {
            error_log('[ANSTAT Scoop Racer Config] category=config_invalid_return path="' . $candidate . '"');
            continue;
        }
        $fileConfig = srNormalizeConfigArray($loaded);
        $loadedConfigPath = $candidate;
        break;
    }

    // Collect environment variable overrides mapped through the exact same normalization layer
    $envRaw = [];
    $envKeys = [
        'DB_HOST', 'MYSQL_HOST', 'db_host',
        'DB_PORT', 'MYSQL_PORT', 'db_port',
        'DB_NAME', 'MYSQL_DATABASE', 'db_name',
        'DB_USER', 'MYSQL_USER', 'db_user',
        'DB_PASS', 'MYSQL_PASSWORD', 'db_pass',
        'SCOOP_RACER_HMAC_SECRET', 'hmac_secret',
        'SCOOP_RACER_ADMIN_SETUP_TOKEN', 'admin_setup_token',
    ];
    foreach ($envKeys as $envKey) {
        $val = getenv($envKey);
        if ($val !== false && $val !== '') {
            $envRaw[$envKey] = (string)$val;
            continue;
        }
        if (isset($_ENV[$envKey]) && $_ENV[$envKey] !== '') {
            $envRaw[$envKey] = (string)$_ENV[$envKey];
            continue;
        }
        if (isset($_SERVER[$envKey]) && $_SERVER[$envKey] !== '') {
            $envRaw[$envKey] = (string)$_SERVER[$envKey];
        }
    }
    $envNormalized = srNormalizeConfigArray($envRaw);

    $canonicalKeys = ['db_host', 'db_port', 'db_name', 'db_user', 'db_pass', 'hmac_secret', 'admin_setup_token'];
    $resolved = [];
    foreach ($canonicalKeys as $k) {
        if (($envNormalized[$k] ?? '') !== '' && !($k === 'db_port' && !isset($envRaw['DB_PORT'], $envRaw['MYSQL_PORT'], $envRaw['db_port']))) {
            $resolved[$k] = $envNormalized[$k];
        } elseif (($fileConfig[$k] ?? '') !== '') {
            $resolved[$k] = $fileConfig[$k];
        } else {
            $resolved[$k] = $k === 'db_port' ? '3306' : '';
        }
    }

    $missingRequired = [];
    foreach (['db_host', 'db_name', 'db_user', 'db_pass'] as $reqKey) {
        if (trim((string)$resolved[$reqKey]) === '') {
            $missingRequired[] = $reqKey;
        }
    }

    $source = $loadedConfigPath !== null
        ? 'file_loaded'
        : (count($missingRequired) === 0 ? 'env_only' : ($openBasedirBlocked ? 'open_basedir_blocked' : 'missing'));

    $GLOBALS['_sr_config_diag'] = [
        'configLoaded' => $loadedConfigPath !== null,
        'source' => $source,
        'openBasedirBlocked' => $openBasedirBlocked,
        'missingKeys' => $missingRequired,
        'normalizedKeys' => array_keys($resolved),
    ];

    if ($loadedConfigPath === null && count($missingRequired) > 0) {
        error_log(sprintf(
            '[ANSTAT Scoop Racer Config] category=%s missing=[%s] checked=[%s] docroot="%s"',
            $openBasedirBlocked ? 'open_basedir_restricted' : 'config_missing',
            implode(',', $missingRequired),
            implode(',', $checkedPaths),
            (string)($_SERVER['DOCUMENT_ROOT'] ?? 'unset')
        ));
    } elseif ($loadedConfigPath !== null && count($missingRequired) > 0) {
        error_log(sprintf(
            '[ANSTAT Scoop Racer Config] category=config_incomplete path="%s" missing=[%s]',
            $loadedConfigPath,
            implode(',', $missingRequired)
        ));
    }

    return $resolved;
}

/**
 * Server-side non-sensitive diagnostic summary (never returns secret values or credentials).
 */
function srGetConfigDiagnostics(): array
{
    srResolveConfig();
    return $GLOBALS['_sr_config_diag'] ?? [
        'configLoaded' => false,
        'source' => 'missing',
        'openBasedirBlocked' => false,
        'missingKeys' => ['db_host', 'db_name', 'db_user', 'db_pass'],
        'normalizedKeys' => ['db_host', 'db_port', 'db_name', 'db_user', 'db_pass', 'hmac_secret', 'admin_setup_token'],
    ];
}
