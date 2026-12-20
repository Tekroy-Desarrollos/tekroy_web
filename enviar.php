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

// Campo trampa: las personas no lo ven; los bots suelen llenarlo.
if (!empty($_POST['sitio_web'])) {
    responder(200, ['ok' => true]);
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
