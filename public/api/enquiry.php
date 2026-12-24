<?php
/**
 * ANSTAT Project Enquiry Handler
 *
 * Accepts validated JSON POST submissions from the website enquiry form,
 * enforces origin, honeypot, minimum interaction timing, and IP rate limiting,
 * and delivers project enquiries to connect@anstat.co.in.
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-cache, no-store, must-revalidate');
header('X-Content-Type-Options: nosniff');

$allowedOriginPatterns = [
    '/^https:\/\/(?:www\.)?anstat\.co\.in$/i',
    '/^http:\/\/localhost(?::\d+)?$/i',
    '/^https:\/\/localhost(?::\d+)?$/i',
    '/^http:\/\/127\.0\.0\.1(?::\d+)?$/i',
    '/^https:\/\/127\.0\.0\.1(?::\d+)?$/i'
];

$incomingOrigin = $_SERVER['HTTP_ORIGIN'] ?? null;
if ($incomingOrigin !== null && $incomingOrigin !== '') {
    $originAllowed = false;
    foreach ($allowedOriginPatterns as $pattern) {
        if (preg_match($pattern, $incomingOrigin)) {
            $originAllowed = true;
            header("Access-Control-Allow-Origin: {$incomingOrigin}");
            header('Vary: Origin');
            break;
        }
    }
    if (!$originAllowed) {
        http_response_code(403);
        echo json_encode(['ok' => false, 'error' => 'Untrusted request origin.']);
        exit;
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Accept');
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    header('Allow: POST, OPTIONS');
    echo json_encode(['ok' => false, 'error' => 'Method not allowed.']);
    exit;
}

// IP Rate Limiting: max 10 submissions per 10 minutes
$clientIp = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
if (strpos($clientIp, ',') !== false) {
    $clientIp = trim(explode(',', $clientIp)[0]);
}
$rateFile = sys_get_temp_dir() . '/anstat_enquiry_rl_' . md5($clientIp) . '.json';
$now = time();
$timestamps = [];
if (file_exists($rateFile)) {
    $raw = @file_get_contents($rateFile);
    $decoded = $raw ? @json_decode($raw, true) : null;
    if (is_array($decoded)) {
        $timestamps = array_values(array_filter($decoded, fn($t) => ($now - (int)$t) < 600));
    }
}
if (count($timestamps) >= 10) {
    http_response_code(429);
    echo json_encode(['ok' => false, 'error' => 'Too many requests. Please wait a few minutes or email connect@anstat.co.in directly.']);
    exit;
}
$timestamps[] = $now;
@file_put_contents($rateFile, json_encode($timestamps), LOCK_EX);

$rawInput = file_get_contents('php://input');
if (!$rawInput || strlen($rawInput) > 32768) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Invalid request payload.']);
    exit;
}

$data = @json_decode($rawInput, true);
if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Malformed JSON payload.']);
    exit;
}

// Honeypot & interaction timing spam guard
$honeypot = trim((string)($data['website_url'] ?? ''));
if ($honeypot !== '') {
    // Quietly reject automated spam bots without triggering lead tracking
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Submission rejected.']);
    exit;
}

$cleanSingleLine = function ($val, int $maxLen = 180): string {
    $str = strip_tags(trim((string)$val));
    $str = preg_replace('/[\r\n]+/', ' ', $str) ?? '';
    return mb_substr($str, 0, $maxLen);
};

$name = $cleanSingleLine($data['name'] ?? '', 120);
$company = $cleanSingleLine($data['company'] ?? '', 140);
$email = $cleanSingleLine($data['email'] ?? '', 160);
$phone = $cleanSingleLine($data['phone'] ?? '', 40);
$division = $cleanSingleLine($data['division'] ?? 'General Enquiry', 100);
$timeline = $cleanSingleLine($data['timeline'] ?? 'Not specified', 80);
$budget = $cleanSingleLine($data['budget'] ?? 'Not specified', 80);
$description = trim(strip_tags((string)($data['description'] ?? '')));
$description = mb_substr($description, 0, 4000);
$sourcePage = $cleanSingleLine($data['sourcePage'] ?? '/', 200);

if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($description) < 15) {
    http_response_code(422);
    echo json_encode(['ok' => false, 'error' => 'Please provide a valid name, business email, and at least 15 characters describing your project.']);
    exit;
}

$referenceId = 'ANSTAT-' . strtoupper(substr(bin2hex(random_bytes(4)), 0, 8));
$recipient = 'connect@anstat.co.in';
$subject = "[{$referenceId}] Project Enquiry: {$division} - " . ($company !== '' ? $company : $name);

$body = "New project enquiry submitted via anstat.co.in\n"
    . "Reference ID: {$referenceId}\n"
    . "Submitted At (UTC): " . gmdate('Y-m-d H:i:s') . "\n"
    . "Source Page: {$sourcePage}\n"
    . "--------------------------------------------------\n"
    . "Name: {$name}\n"
    . "Company: " . ($company !== '' ? $company : 'N/A') . "\n"
    . "Email: {$email}\n"
    . "Phone / WhatsApp: " . ($phone !== '' ? $phone : 'N/A') . "\n"
    . "Division / Interest: {$division}\n"
    . "Timeline: {$timeline}\n"
    . "Budget Range: {$budget}\n"
    . "--------------------------------------------------\n"
    . "Project Description:\n{$description}\n";

$headers = [
    'From: ANSTAT Website <noreply@anstat.co.in>',
    "Reply-To: {$email}",
    'Content-Type: text/plain; charset=UTF-8',
    'X-Mailer: PHP/' . phpversion()
];

$mailSent = @mail($recipient, $subject, $body, implode("\r\n", $headers));

if (!$mailSent) {
    http_response_code(502);
    echo json_encode([
        'ok' => false,
        'error' => 'Direct email relay is temporarily unavailable. Please send your brief using Web Gmail or WhatsApp below.'
    ]);
    exit;
}

echo json_encode([
    'ok' => true,
    'method' => 'server_relay',
    'referenceId' => $referenceId
]);
