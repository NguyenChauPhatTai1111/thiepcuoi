<?php
// Apache/PHP adapter. Vercel uses wishes.js; both use the same JSON structure.
declare(strict_types=1);

final class WishError extends RuntimeException {
    public string $errorCode;
    public function __construct(int $status, string $errorCode, string $message) {
        parent::__construct($message, $status); $this->errorCode = $errorCode;
    }
}

function respond(int $status, array $body): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    header('X-Wedding-Api: php-json');
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}

function public_wishes(array $responses): array {
    $wishes = [];
    foreach ($responses as $response) {
        if (isset($response['message']) && is_string($response['message']) && trim($response['message']) !== '') {
            $wishes[] = array_intersect_key($response, array_flip(['id','name','message','created_at']));
        }
    }
    return $wishes;
}

function with_document(bool $write, callable $operation): array {
    $file = getenv('WEDDING_DATA_FILE') ?: dirname(__DIR__) . '/data/responses.json';
    $directory = dirname($file);
    if (!is_dir($directory) && !@mkdir($directory, 0700, true) && !is_dir($directory)) {
        throw new WishError(503, 'STORAGE_NOT_WRITABLE', 'Chưa lưu được lời chúc. Bạn thử lại sau nhé.');
    }
    $lock = @fopen($file . '.lock', 'c');
    if (!$lock || !flock($lock, $write ? LOCK_EX : LOCK_SH)) {
        if ($lock) fclose($lock);
        throw new WishError(503, 'STORAGE_NOT_WRITABLE', 'Sổ lời chúc đang bận. Bạn thử lại một chút nữa nhé.');
    }
    try {
        $responses = [];
        if (is_file($file)) {
            $text = @file_get_contents($file);
            if ($text === false) throw new RuntimeException('Unable to read guestbook');
            $document = json_decode(preg_replace('/^\xEF\xBB\xBF/', '', $text), true);
            if (json_last_error() !== JSON_ERROR_NONE || !is_array($document) || ($document['version'] ?? null) !== 1 || !is_array($document['responses'] ?? null)) {
                throw new WishError(500, 'STORAGE_INVALID_JSON', 'Sổ lời chúc đang được kiểm tra. Bạn thử lại sau nhé.');
            }
            $responses = $document['responses'];
        }
        return $operation($responses, $file);
    } finally { flock($lock, LOCK_UN); fclose($lock); }
}

function save_document(string $file, array $responses): void {
    $temporary = tempnam(dirname($file), '.wishes-');
    if ($temporary === false) throw new RuntimeException('Unable to create guestbook transaction');
    try {
        $text = json_encode(['version'=>1, 'responses'=>$responses], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
        if ($text === false || @file_put_contents($temporary, $text . "\n") !== strlen($text) + 1) throw new RuntimeException('Unable to write guestbook');
        @chmod($temporary, 0600);
        for ($attempt = 0; $attempt < 10; $attempt++) {
            if (@rename($temporary, $file)) return;
            usleep(20000 * ($attempt + 1));
        }
        throw new RuntimeException('Unable to replace guestbook');
    } finally { if (is_file($temporary)) @unlink($temporary); }
}

function validate_response(array $data): array {
    $name = $data['name'] ?? ''; $phone = $data['phone'] ?? '';
    $attendance = $data['attendance'] ?? ''; $guests = $data['guests'] ?? '';
    $side = $data['side'] ?? '';
    $message = $data['message'] ?? ''; $id = $data['submissionId'] ?? null;
    if (!is_string($name) || !is_string($phone) || !is_string($message) ||
        !in_array($attendance, ['','yes','no'], true) || !in_array($side, ['','groom','bride'], true) || ($data['website'] ?? '') !== '' ||
        (!is_string($guests) && !is_int($guests) && !is_float($guests)) ||
        ($id !== null && (!is_string($id) || !preg_match('/^[a-z0-9-]{16,80}$/i', $id)))) {
        throw new WishError(400, 'INVALID_RESPONSE', 'Bạn kiểm tra lại tên, số người và nội dung lời chúc nhé.');
    }
    $guestText = trim((string)$guests);
    $guestCount = $guestText === '' ? null : (is_numeric($guestText) && abs((float)$guestText) <= 9007199254740991 && (float)$guestText === floor((float)$guestText) ? (int)$guestText : $guestText);
    return ['id'=>$id ?? bin2hex(random_bytes(16)), 'name'=>trim($name) === '' ? 'Khách mời' : trim($name), 'phone'=>trim($phone),
        'attendance'=>$attendance, 'side'=>$side, 'guests'=>$guestCount, 'message'=>trim($message),
        'created_at'=>(new DateTimeImmutable('now', new DateTimeZone('UTC')))->format('Y-m-d\TH:i:s.v\Z')];
}

try {
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if ($method === 'GET') {
        respond(200, with_document(false, static fn(array $responses): array => public_wishes($responses)));
    } elseif ($method === 'POST') {
        if (isset($_SERVER['HTTP_ORIGIN'])) {
            $origin = parse_url($_SERVER['HTTP_ORIGIN']);
            $originHost = is_array($origin) ? ($origin['host'] ?? '') . (isset($origin['port']) ? ':' . $origin['port'] : '') : '';
            if (!in_array($origin['scheme'] ?? '', ['http','https'], true) || strcasecmp($originHost, $_SERVER['HTTP_HOST'] ?? '') !== 0) {
                throw new WishError(403, 'INVALID_ORIGIN', 'Bạn gửi lời chúc trực tiếp từ trang thiệp nhé.');
            }
        }
        if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) throw new WishError(415, 'JSON_REQUIRED', 'Nội dung gửi phải có định dạng JSON.');
        $body = file_get_contents('php://input', false, null, 0, 16001);
        if ($body === false || strlen($body) > 16000) throw new WishError(413, 'BODY_TOO_LARGE', 'Lời chúc quá dài.');
        $decoded = json_decode($body);
        if (json_last_error() !== JSON_ERROR_NONE || !is_object($decoded)) throw new WishError(400, 'INVALID_JSON', 'Không đọc được nội dung gửi.');
        $response = validate_response((array)$decoded);
        $result = with_document(true, static function(array $responses, string $file) use ($response): array {
            foreach ($responses as $existing) {
                if (($existing['id'] ?? null) !== $response['id']) continue;
                foreach (['name','phone','attendance','guests','message','side'] as $key) {
                    if (($existing[$key] ?? ($key === 'side' ? '' : null)) !== $response[$key]) throw new WishError(409, 'SUBMISSION_CONFLICT', 'Thông tin gửi lại đã thay đổi. Bạn tải lại trang rồi gửi nhé.');
                }
                return ['created'=>false, 'wishes'=>public_wishes($responses)];
            }
            array_unshift($responses, $response); save_document($file, $responses);
            return ['created'=>true, 'wishes'=>public_wishes($responses)];
        });
        respond($result['created'] ? 201 : 200, $result['wishes']);
    } else {
        header('Allow: GET, POST'); respond(405, ['error'=>'Phương thức không hỗ trợ.', 'code'=>'METHOD_NOT_ALLOWED']);
    }
} catch (WishError $error) {
    respond($error->getCode(), ['error'=>$error->getMessage(), 'code'=>$error->errorCode]);
} catch (Throwable $error) {
    error_log('Guestbook PHP: ' . get_class($error));
    respond(500, ['error'=>'Chưa lưu được lời chúc. Nội dung vẫn được giữ lại, bạn thử lại nhé.', 'code'=>'STORAGE_UNAVAILABLE']);
}
