<?php
declare(strict_types=1);

use PHPMailer\PHPMailer\Exception as MailerException;
use PHPMailer\PHPMailer\PHPMailer;

require_once __DIR__ . '/../vendor/autoload.php';

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(405, ['success' => false, 'message' => 'Method not allowed']);
}

$env = loadEnv(__DIR__ . '/../.env');

try {
    enforceOriginPolicy($env);
    $ipAddress = clientIp();
    enforceRateLimit($ipAddress, $env);

    $rawBody = file_get_contents('php://input');
    if (!is_string($rawBody) || strlen($rawBody) > 32_768) {
        throw new RuntimeException('Invalid payload size.');
    }

    $payload = json_decode($rawBody, true, 512, JSON_THROW_ON_ERROR);
    if (!is_array($payload)) {
        throw new RuntimeException('Invalid JSON payload.');
    }

    if (!empty($payload['company_website'])) {
        respond(200, ['success' => true]);
    }

    $lead = validateLeadPayload($payload, $ipAddress);

    $emailSent = sendLeadEmail($lead, $env);
    $autoReplySent = sendPatientAutoReply($lead, $env);
    $sheetSent = submitToGoogleScript($lead, $env);

    if (!$emailSent && !$sheetSent && !$autoReplySent) {
        throw new RuntimeException('Lead delivery failed.');
    }

    respond(200, ['success' => true]);
} catch (Throwable $e) {
    logError($e->getMessage());
    respond(400, ['success' => false, 'message' => 'Unable to submit lead right now.']);
}

function sendLeadEmail(array $lead, array $env): bool
{
    $host = envRequired($env, 'SMTP_HOST');
    $port = (int) ($env['SMTP_PORT'] ?? 587);
    $username = envRequired($env, 'SMTP_USER');
    $password = envRequired($env, 'SMTP_PASS');
    $fromEmail = envRequired($env, 'MAIL_FROM');
    $fromName = $env['MAIL_FROM_NAME'] ?? '772 Implant Website';
    $recipientRaw = $env['LEAD_RECIPIENT_EMAILS'] ?? ($env['LEAD_RECIPIENT_EMAIL'] ?? 'implantteeth@gmail.com');
    $recipients = parseEmailList($recipientRaw);
    $encryption = strtolower(trim((string) ($env['SMTP_ENCRYPTION'] ?? 'tls')));
    $timeout = (int) ($env['SMTP_TIMEOUT'] ?? 15);

    try {
        $mail = new PHPMailer(true);
        $mail->isSMTP();
        $mail->Host = $host;
        $mail->Port = $port;
        $mail->SMTPAuth = true;
        $mail->Username = $username;
        $mail->Password = $password;
        $mail->Timeout = $timeout;

        if ($encryption === 'ssl') {
            $mail->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;
        } elseif ($encryption === 'none') {
            $mail->SMTPSecure = '';
            $mail->SMTPAutoTLS = false;
        } else {
            $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
        }

        $mail->setFrom($fromEmail, $fromName);
        if ($recipients === []) {
            throw new RuntimeException('No lead recipients configured.');
        }

        foreach ($recipients as $recipient) {
            $mail->addAddress($recipient);
        }

        if ($lead['email'] !== '') {
            $mail->addReplyTo($lead['email'], $lead['name']);
        }

        $mail->Subject = '[772 Implant] New ' . ucfirst($lead['formType']) . ' Lead - ' . ($lead['name'] !== '' ? $lead['name'] : 'Unknown');
        $mail->isHTML(true);
        $mail->Body = buildHtmlEmailBody($lead);
        $mail->AltBody = buildTextEmailBody($lead);

        return $mail->send();
    } catch (MailerException $e) {
        logError('SMTP send failed: ' . $e->getMessage());
        return false;
    }
}

function sendPatientAutoReply(array $lead, array $env): bool
{
    $enabled = strtolower(trim((string) ($env['ENABLE_PATIENT_AUTOREPLY'] ?? 'true')));
    if (in_array($enabled, ['0', 'false', 'no', 'off'], true)) {
        return false;
    }

    if ($lead['email'] === '' || !filter_var($lead['email'], FILTER_VALIDATE_EMAIL)) {
        return false;
    }

    $host = envRequired($env, 'SMTP_HOST');
    $port = (int) ($env['SMTP_PORT'] ?? 587);
    $username = envRequired($env, 'SMTP_USER');
    $password = envRequired($env, 'SMTP_PASS');
    $fromEmail = $env['MAIL_FROM_TO_PATIENT'] ?? ($env['MAIL_FROM'] ?? '');
    $fromName = $env['MAIL_FROM_TO_PATIENT_NAME'] ?? ($env['MAIL_FROM_NAME'] ?? '772 Implant');
    $officeReplyTo = $env['MAIL_FROM'] ?? $fromEmail;
    $encryption = strtolower(trim((string) ($env['SMTP_ENCRYPTION'] ?? 'tls')));
    $timeout = (int) ($env['SMTP_TIMEOUT'] ?? 15);

    if ($fromEmail === '') {
        return false;
    }

    try {
        $mail = new PHPMailer(true);
        $mail->isSMTP();
        $mail->Host = $host;
        $mail->Port = $port;
        $mail->SMTPAuth = true;
        $mail->Username = $username;
        $mail->Password = $password;
        $mail->Timeout = $timeout;

        if ($encryption === 'ssl') {
            $mail->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;
        } elseif ($encryption === 'none') {
            $mail->SMTPSecure = '';
            $mail->SMTPAutoTLS = false;
        } else {
            $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
        }

        $mail->setFrom($fromEmail, $fromName);
        if ($officeReplyTo !== '' && filter_var($officeReplyTo, FILTER_VALIDATE_EMAIL)) {
            $mail->addReplyTo($officeReplyTo, '772 Implant Team');
        }
        $mail->addAddress($lead['email'], $lead['name'] !== '' ? $lead['name'] : 'Patient');
        $mail->Subject = 'We received your request - 772 Implant';
        $mail->CharSet = 'UTF-8';
        $mail->Encoding = 'base64';
        $mail->isHTML(true);
        $mail->Body = buildPatientAutoReplyHtml($lead, $fromName);
        $mail->AltBody = buildPatientAutoReplyText($lead, $fromName);
        return $mail->send();
    } catch (Throwable $e) {
        logError('Patient auto-reply failed: ' . $e->getMessage());
        return false;
    }
}

function submitToGoogleScript(array $lead, array $env): bool
{
    $url = trim((string) ($env['GOOGLE_SCRIPT_URL'] ?? ''));
    $debugPipeline = isTruthy((string) ($env['DEBUG_LEAD_PIPELINE'] ?? 'false'));

    if ($debugPipeline) {
        $urlHost = $url !== '' ? ((string) parse_url($url, PHP_URL_HOST)) : '';
        logError('Google Script config: url_present=' . ($url !== '' ? 'true' : 'false') . ' url_host=' . $urlHost . ' token_present=' . (($env['GOOGLE_SCRIPT_TOKEN'] ?? '') !== '' ? 'true' : 'false'));
    }

    if ($url === '') {
        return false;
    }

    $token = trim((string) ($env['GOOGLE_SCRIPT_TOKEN'] ?? ''));
    $caBundlePath = trim((string) ($env['CURL_CA_BUNDLE'] ?? ''));
    $allowInsecureLocalSsl = isTruthy((string) ($env['ALLOW_INSECURE_SSL_LOCAL'] ?? 'false'));
    $isDevelopment = strtolower(trim((string) ($env['APP_ENV'] ?? 'production'))) === 'development';

    $body = [
        'integrationToken' => $token,
        'formType' => $lead['formType'],
        'name' => $lead['name'],
        'first_name' => $lead['firstName'],
        'last_name' => $lead['lastName'],
        'email' => $lead['email'],
        'phone' => $lead['phone'],
        'zip' => $lead['zip'],
        'subject' => $lead['subject'],
        'interest' => $lead['interest'],
        'contact_method' => $lead['contactMethod'],
        'best_time' => $lead['bestTime'],
        'message' => $lead['message'],
        'quiz_answers' => $lead['quizAnswers'],
        'quiz_score' => $lead['quizScore'],
        'page_url' => $lead['pageUrl'],
        'referrer' => $lead['referrer'],
        'user_agent' => $lead['userAgent'],
        'timezone' => $lead['timezone'],
        'submitted_at' => $lead['submittedAt'],
        'ip_address' => $lead['ipAddress'],
    ];

    $ch = curl_init($url);
    $options = [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode($body, JSON_UNESCAPED_SLASHES),
        CURLOPT_TIMEOUT => 10,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
    ];

    if ($caBundlePath !== '' && is_file($caBundlePath)) {
        $options[CURLOPT_CAINFO] = $caBundlePath;
    }

    curl_setopt_array($ch, $options);

    $response = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $error = curl_error($ch);

    if (
        ($response === false || $status < 200 || $status >= 300)
        && $isDevelopment
        && $allowInsecureLocalSsl
        && stripos($error, 'SSL certificate') !== false
    ) {
        logError('Google Script retry in development with SSL verification disabled.');
        curl_setopt_array($ch, [
            CURLOPT_SSL_VERIFYPEER => false,
            CURLOPT_SSL_VERIFYHOST => 0,
        ]);
        $response = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $error = curl_error($ch);
    }

    curl_close($ch);

    if ($response === false || $status < 200 || $status >= 300) {
        logError('Google Script submit failed. Status=' . $status . ' Error=' . $error);
        return false;
    }

    return true;
}

function validateLeadPayload(array $payload, string $ipAddress): array
{
    $formType = cleanText($payload['formType'] ?? '', 32);
    $allowedFormTypes = ['contact', 'consultation', 'popup', 'quiz'];
    if (!in_array($formType, $allowedFormTypes, true)) {
        throw new RuntimeException('Unknown form type.');
    }

    $firstName = cleanText($payload['first_name'] ?? '', 80);
    $lastName = cleanText($payload['last_name'] ?? '', 80);
    $name = cleanText($payload['name'] ?? trim($firstName . ' ' . $lastName), 160);
    $email = cleanEmail($payload['email'] ?? '');
    $phone = cleanText($payload['phone'] ?? '', 32);

    $requiredByForm = [
        'contact' => ['firstName', 'lastName', 'email', 'phone', 'zip', 'message'],
        'consultation' => ['firstName', 'lastName', 'email', 'phone', 'zip', 'interest'],
        'popup' => ['name', 'phone', 'zip'],
        'quiz' => ['name', 'email', 'phone', 'zip'],
    ];

    $lead = [
        'formType' => $formType,
        'firstName' => $firstName,
        'lastName' => $lastName,
        'name' => $name,
        'email' => $email,
        'phone' => $phone,
        'zip' => cleanText((string) ($payload['zip'] ?? $payload['postal_code'] ?? $payload['address-1-zip'] ?? ''), 12),
        'subject' => cleanText($payload['subject'] ?? '', 120),
        'interest' => cleanText($payload['interest'] ?? '', 120),
        'contactMethod' => cleanText($payload['contact_method'] ?? '', 40),
        'bestTime' => cleanText($payload['best_time'] ?? '', 60),
        'message' => cleanMultilineText($payload['message'] ?? '', 3000),
        'quizAnswers' => normalizeQuizAnswers($payload['quiz_answers'] ?? []),
        'quizScore' => cleanText((string) ($payload['quiz_score'] ?? ''), 40),
        'pageUrl' => cleanText($payload['pageUrl'] ?? '', 400),
        'referrer' => cleanText($payload['referrer'] ?? '', 400),
        'userAgent' => cleanText($payload['userAgent'] ?? ($_SERVER['HTTP_USER_AGENT'] ?? ''), 400),
        'timezone' => cleanText($payload['timezone'] ?? '', 60),
        'submittedAt' => cleanText($payload['submittedAt'] ?? gmdate(DATE_ATOM), 64),
        'ipAddress' => $ipAddress,
    ];

    foreach ($requiredByForm[$formType] as $field) {
        if ($lead[$field] === '') {
            throw new RuntimeException('Missing required field: ' . $field);
        }
    }

    if ($lead['email'] !== '' && !filter_var($lead['email'], FILTER_VALIDATE_EMAIL)) {
        throw new RuntimeException('Invalid email address.');
    }

    if ($lead['phone'] !== '' && !preg_match('/^[0-9\s\-\(\)\+\.]{10,32}$/', $lead['phone'])) {
        throw new RuntimeException('Invalid phone number.');
    }

    if ($lead['zip'] !== '' && !preg_match('/^\d{5}(?:-\d{4})?$/', $lead['zip'])) {
        throw new RuntimeException('Invalid ZIP code.');
    }

    return $lead;
}

function buildHtmlEmailBody(array $lead): string
{
    $rows = [
        'Form Type' => ucfirst($lead['formType']),
        'Name' => $lead['name'],
        'First Name' => $lead['firstName'],
        'Last Name' => $lead['lastName'],
        'Email' => $lead['email'],
        'Phone' => $lead['phone'],
        'ZIP' => $lead['zip'],
        'Subject' => $lead['subject'],
        'Interest' => $lead['interest'],
        'Preferred Contact Method' => $lead['contactMethod'],
        'Best Time' => $lead['bestTime'],
        'Message' => $lead['message'],
        'Quiz Answers' => json_encode($lead['quizAnswers'], JSON_UNESCAPED_SLASHES),
        'Quiz Score' => $lead['quizScore'],
        'Page URL' => $lead['pageUrl'],
        'Referrer' => $lead['referrer'],
        'Timezone' => $lead['timezone'],
        'Submitted At' => $lead['submittedAt'],
        'IP Address' => $lead['ipAddress'],
    ];

    $html = '<h2>New Website Lead</h2><table cellpadding="8" cellspacing="0" border="1" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px;">';
    foreach ($rows as $label => $value) {
        if ($value === '' || $value === '[]') {
            continue;
        }
        $html .= '<tr><th align="left" style="background:#f7f7f7;">' . htmlspecialchars($label, ENT_QUOTES, 'UTF-8') . '</th><td>' . nl2br(htmlspecialchars((string) $value, ENT_QUOTES, 'UTF-8')) . '</td></tr>';
    }
    $html .= '</table>';

    return $html;
}

function buildTextEmailBody(array $lead): string
{
    $lines = [
        'New Website Lead',
        '================',
        'Form Type: ' . ucfirst($lead['formType']),
        'Name: ' . $lead['name'],
        'First Name: ' . $lead['firstName'],
        'Last Name: ' . $lead['lastName'],
        'Email: ' . $lead['email'],
        'Phone: ' . $lead['phone'],
        'ZIP: ' . $lead['zip'],
        'Subject: ' . $lead['subject'],
        'Interest: ' . $lead['interest'],
        'Preferred Contact Method: ' . $lead['contactMethod'],
        'Best Time: ' . $lead['bestTime'],
        'Message: ' . $lead['message'],
        'Quiz Answers: ' . json_encode($lead['quizAnswers'], JSON_UNESCAPED_SLASHES),
        'Quiz Score: ' . $lead['quizScore'],
        'Page URL: ' . $lead['pageUrl'],
        'Referrer: ' . $lead['referrer'],
        'Timezone: ' . $lead['timezone'],
        'Submitted At: ' . $lead['submittedAt'],
        'IP Address: ' . $lead['ipAddress'],
    ];

    return implode("\n", array_filter($lines, static fn($line) => !str_ends_with($line, ': ')));
}

function buildPatientAutoReplyHtml(array $lead, string $fromName): string
{
    $name = $lead['firstName'] !== '' ? $lead['firstName'] : ($lead['name'] !== '' ? $lead['name'] : 'there');
    $safeName = htmlspecialchars($name, ENT_QUOTES, 'UTF-8');
    $safeFormType = htmlspecialchars(ucfirst($lead['formType']), ENT_QUOTES, 'UTF-8');
    $logoUrl = 'https://772implant.com/assets/images/logos/772Implant-Logo.png';

    return '<!doctype html>'
        . '<html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>'
        . '<body style="margin:0;padding:0;background:#f7f8fb;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">'
        . '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f7f8fb;padding:24px 12px;">'
        . '<tr><td align="center">'
        . '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:620px;background:#ffffff;border:1px solid #e5e7eb;border-radius:10px;">'
        . '<tr><td style="padding:24px 24px 12px;background:#0b4f88;border-radius:10px 10px 0 0;">'
        . '<img src="' . htmlspecialchars($logoUrl, ENT_QUOTES, 'UTF-8') . '" alt="772 Implant" width="180" style="display:block;max-width:180px;height:auto;border:0;outline:none;text-decoration:none;">'
        . '<div style="font-size:14px;line-height:1.4;color:#dbeafe;margin-top:6px;">Your request has been received</div>'
        . '</td></tr>'
        . '<tr><td style="padding:24px;">'
        . '<p style="margin:0 0 14px;font-size:16px;line-height:1.6;">Hi ' . $safeName . ',</p>'
        . '<p style="margin:0 0 14px;font-size:15px;line-height:1.7;">Thank you for contacting 772 Implant. We received your <strong>' . $safeFormType . '</strong> request and our team will follow up as soon as possible during business hours.</p>'
        . '<p style="margin:0 0 14px;font-size:15px;line-height:1.7;">If you need immediate assistance, please call us at <a href="tel:+17724675268" style="color:#0b4f88;text-decoration:none;font-weight:700;">(772) 467-5268</a>.</p>'
        . '<p style="margin:0 0 18px;font-size:15px;line-height:1.7;">We look forward to helping you take the next step toward your smile goals.</p>'
        . '<p style="margin:0;font-size:15px;line-height:1.7;">Warm regards,<br><strong>Dr. Jame Horan</strong><br>772 Implant<br>900 SE Ocean Blvd., Suite A-103, Stuart, FL 34994</p>'
        . '</td></tr>'
        . '<tr><td style="padding:16px 24px;border-top:1px solid #e5e7eb;background:#fafafa;border-radius:0 0 10px 10px;">'
        . '<div style="font-size:12px;line-height:1.6;color:#6b7280;">'
        . 'Phone: <a href="tel:+17724675268" style="color:#0b4f88;text-decoration:none;">(772) 467-5268</a> | Website: <a href="https://772implant.com" style="color:#0b4f88;text-decoration:none;">772implant.com</a><br>'
        . 'This is a transactional confirmation email regarding your website request.'
        . '</div>'
        . '</td></tr>'
        . '</table>'
        . '</td></tr></table>'
        . '</body></html>';
}

function buildPatientAutoReplyText(array $lead, string $fromName): string
{
    $name = $lead['firstName'] !== '' ? $lead['firstName'] : ($lead['name'] !== '' ? $lead['name'] : 'there');
    $formType = ucfirst($lead['formType']);
    return "Hi {$name},\n\nThank you for contacting 772 Implant. We received your {$formType} request and our team will follow up as soon as possible during business hours.\n\nIf you need immediate assistance, call us at (772) 467-5268.\n\nWarm regards,\nDr. Jame Horan\n772 Implant\n900 SE Ocean Blvd., Suite A-103, Stuart, FL 34994\n772implant.com";
}

function enforceOriginPolicy(array $env): void
{
    $originHeader = trim((string) ($_SERVER['HTTP_ORIGIN'] ?? ''));
    $refererHeader = trim((string) ($_SERVER['HTTP_REFERER'] ?? ''));
    $allowed = array_values(array_filter(array_map('trim', explode(',', (string) ($env['ALLOWED_ORIGINS'] ?? '')))));

    if ($allowed === []) {
        return;
    }

    foreach ($allowed as $allowedOrigin) {
        if ($originHeader !== '' && stripos($originHeader, $allowedOrigin) === 0) {
            return;
        }
        if ($refererHeader !== '' && stripos($refererHeader, $allowedOrigin) === 0) {
            return;
        }
    }

    throw new RuntimeException('Origin blocked.');
}

function enforceRateLimit(string $ipAddress, array $env): void
{
    $windowSeconds = max(60, (int) ($env['RATE_LIMIT_WINDOW_SECONDS'] ?? 900));
    $maxRequests = max(1, (int) ($env['RATE_LIMIT_MAX_REQUESTS'] ?? 8));

    $bucketFile = sys_get_temp_dir() . DIRECTORY_SEPARATOR . '772implant_rate_' . sha1($ipAddress) . '.json';
    $now = time();

    $timestamps = [];
    if (is_file($bucketFile)) {
        $existing = file_get_contents($bucketFile);
        $decoded = json_decode((string) $existing, true);
        if (is_array($decoded)) {
            $timestamps = array_filter($decoded, static fn($ts) => is_int($ts) || ctype_digit((string) $ts));
            $timestamps = array_map('intval', $timestamps);
        }
    }

    $timestamps = array_values(array_filter($timestamps, static fn(int $ts) => ($now - $ts) < $windowSeconds));

    if (count($timestamps) >= $maxRequests) {
        throw new RuntimeException('Rate limit exceeded.');
    }

    $timestamps[] = $now;
    file_put_contents($bucketFile, json_encode($timestamps), LOCK_EX);
}

function normalizeQuizAnswers(mixed $value): array
{
    if (!is_array($value)) {
        return [];
    }

    $safe = [];
    foreach ($value as $key => $answer) {
        $cleanKey = cleanText((string) $key, 80);
        $cleanVal = cleanText((string) $answer, 200);
        if ($cleanKey !== '' && $cleanVal !== '') {
            $safe[$cleanKey] = $cleanVal;
        }
    }

    return $safe;
}

function cleanEmail(string $value): string
{
    return substr(trim($value), 0, 254);
}

function cleanText(string $value, int $maxLength): string
{
    $value = trim(preg_replace('/\s+/', ' ', $value) ?? '');
    return mb_substr($value, 0, $maxLength);
}

function cleanMultilineText(string $value, int $maxLength): string
{
    $value = trim(str_replace(["\r\n", "\r"], "\n", $value));
    return mb_substr($value, 0, $maxLength);
}

function clientIp(): string
{
    $candidates = [
        $_SERVER['HTTP_CF_CONNECTING_IP'] ?? '',
        $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '',
        $_SERVER['REMOTE_ADDR'] ?? '',
    ];

    foreach ($candidates as $candidate) {
        if ($candidate === '') {
            continue;
        }

        $parts = explode(',', $candidate);
        foreach ($parts as $part) {
            $ip = trim($part);
            if (filter_var($ip, FILTER_VALIDATE_IP)) {
                return $ip;
            }
        }
    }

    return '0.0.0.0';
}

function loadEnv(string $filePath): array
{
    $env = [];

    if (!is_file($filePath)) {
        return $env;
    }

    $lines = file($filePath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) {
        return $env;
    }

    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || str_starts_with($trimmed, '#') || !str_contains($trimmed, '=')) {
            continue;
        }

        [$key, $value] = explode('=', $trimmed, 2);
        $key = trim($key);
        $value = trim($value);

        if ($key === '') {
            continue;
        }

        $env[$key] = trim($value, " \t\n\r\0\x0B\"");
    }

    return $env;
}

function envRequired(array $env, string $key): string
{
    $value = trim((string) ($env[$key] ?? ''));
    if ($value === '') {
        throw new RuntimeException('Missing required configuration: ' . $key);
    }

    return $value;
}

function logError(string $message): void
{
    $logDir = __DIR__ . '/../storage/logs';
    if (!is_dir($logDir)) {
        mkdir($logDir, 0755, true);
    }

    $line = '[' . gmdate('c') . '] ' . $message . PHP_EOL;
    file_put_contents($logDir . '/lead-errors.log', $line, FILE_APPEND | LOCK_EX);
}

function respond(int $status, array $body): void
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_SLASHES);
    exit;
}

function parseEmailList(string $raw): array
{
    $emails = array_filter(array_map('trim', explode(',', $raw)));
    $valid = [];
    foreach ($emails as $email) {
        if (filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $valid[] = $email;
        }
    }
    return array_values(array_unique($valid));
}

function isTruthy(string $value): bool
{
    return in_array(strtolower(trim($value)), ['1', 'true', 'yes', 'on'], true);
}
