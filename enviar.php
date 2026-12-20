<?php
// Recibe los formularios de contacto del sitio y los envía a contacto@tekroy.cl.
// Responde JSON: {"ok":true} o {"ok":false,"error":"..."}.

header('Content-Type: application/json; charset=utf-8');
header('X-Robots-Tag: noindex');

const DESTINO = 'contacto@tekroy.cl';
const REMITENTE = 'contacto@tekroy.cl';

function responder(int $codigo, array $datos): void {
    http_response_code($codigo);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    responder(405, ['ok' => false, 'error' => 'Método no permitido']);
}

// Los envíos sospechosos reciben un "ok" falso: así el bot no aprende qué lo delató.
function descartar(): void {
    responder(200, ['ok' => true]);
}

// 1) Origen: solo se aceptan envíos hechos desde el propio sitio.
$permitidos = ['tekroy.cl', 'www.tekroy.cl'];
$origen = $_SERVER['HTTP_ORIGIN'] ?? '';
$referer = $_SERVER['HTTP_REFERER'] ?? '';
$hostOrigen = $origen !== '' ? parse_url($origen, PHP_URL_HOST) : ($referer !== '' ? parse_url($referer, PHP_URL_HOST) : '');
if (!in_array($hostOrigen, $permitidos, true)) {
    descartar();
}

// 2) Campo trampa: las personas no lo ven; los bots suelen llenarlo.
if (!empty($_POST['sitio_web'])) {
    descartar();
}

// 3) Trampa de tiempo: el navegador informa cuántos segundos pasaron desde que se abrió
//    la página. Sin ese dato, o con menos de 3 segundos, no es una persona escribiendo.
$segundos = (int)($_POST['tiempo'] ?? 0);
if ($segundos < 3) {
    descartar();
}

// 4) Límite de envíos: máximo 5 por hora desde la misma conexión. Se guarda solo una
//    huella anónima de la IP (hash con sal diaria) y los registros se borran en una hora.
const LIMITE_POR_HORA = 5;
$dirLimite = sys_get_temp_dir() . '/tekroy_formulario';
if (!is_dir($dirLimite)) {
    @mkdir($dirLimite, 0700, true);
}
if (is_dir($dirLimite) && is_writable($dirLimite)) {
    $ahora = time();
    foreach (glob($dirLimite . '/*') ?: [] as $archivo) {
        if (@filemtime($archivo) < $ahora - 3600) {
            @unlink($archivo);
        }
    }
    $huella = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|' . date('Y-m-d') . '|tekroy');
    $registro = $dirLimite . '/' . $huella;
    $marcas = is_file($registro) ? array_filter(array_map('intval', file($registro, FILE_IGNORE_NEW_LINES) ?: []), fn($t) => $t > $ahora - 3600) : [];
    if (count($marcas) >= LIMITE_POR_HORA) {
        responder(429, ['ok' => false, 'error' => 'Demasiados envíos, intenta más tarde']);
    }
    $marcas[] = $ahora;
    @file_put_contents($registro, implode("\n", $marcas), LOCK_EX);
}

// Texto de una línea: sin saltos (evita inyección de cabeceras) y con largo máximo.
function linea(string $clave, int $max = 120): string {
    $v = trim((string)($_POST[$clave] ?? ''));
    $v = preg_replace('/[\r\n\t]+/', ' ', $v);
    return mb_substr($v, 0, $max);
}

$nombre    = linea('nombre');
$correo    = linea('correo');
$empresa   = linea('empresa');
$telefono  = linea('telefono', 40);
$tipo      = linea('tipo', 80);
$etapa     = linea('etapa', 80);
$asunto    = linea('asunto', 120);
$pagina    = linea('pagina', 200);
$mensaje   = mb_substr(trim((string)($_POST['mensaje'] ?? '')), 0, 5000);

if ($nombre === '' || $mensaje === '' || !filter_var($correo, FILTER_VALIDATE_EMAIL)) {
    responder(422, ['ok' => false, 'error' => 'Faltan datos o el correo no es válido']);
}

// 5) Filtro de enlaces: más de 3 enlaces en el mensaje es típico del spam.
if (preg_match_all('~(https?://|www\.)~i', $mensaje) > 3) {
    descartar();
}

if ($asunto === '') {
    $asunto = 'Consulta desde tekroy.cl';
}
$asuntoFinal = '[Web] ' . $asunto . ($tipo !== '' ? ' · ' . $tipo : '');

$cuerpo  = "Nuevo mensaje desde el formulario de tekroy.cl\n\n";
$cuerpo .= "Nombre: {$nombre}\n";
$cuerpo .= "Correo: {$correo}\n";
if ($empresa !== '')  $cuerpo .= "Organización: {$empresa}\n";
if ($telefono !== '') $cuerpo .= "Teléfono: {$telefono}\n";
if ($tipo !== '')     $cuerpo .= "Tipo de organización: {$tipo}\n";
if ($etapa !== '')    $cuerpo .= "Etapa del proyecto: {$etapa}\n";
if ($pagina !== '')   $cuerpo .= "Página: {$pagina}\n";
$cuerpo .= "\nMensaje:\n{$mensaje}\n";

$cabeceras = [
    'From: "Sitio web Tekroy" <' . REMITENTE . '>',
    'Reply-To: ' . $nombre . ' <' . $correo . '>',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
];

$asuntoCodificado = '=?UTF-8?B?' . base64_encode($asuntoFinal) . '?=';
$enviado = mail(DESTINO, $asuntoCodificado, $cuerpo, implode("\r\n", $cabeceras), '-f' . REMITENTE);

if (!$enviado) {
    responder(500, ['ok' => false, 'error' => 'No se pudo enviar']);
}

responder(200, ['ok' => true]);
