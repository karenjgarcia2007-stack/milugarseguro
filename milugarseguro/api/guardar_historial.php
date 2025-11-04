<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type');

// Configuración de la base de datos
$host = 'localhost';
$dbname = 'milugarseguro';  // ⚠️ CAMBIA por tu base de datos
$username = 'root';
$password = '';

try {
    // Conectar a la base de datos
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $username, $password);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    
    // Obtener los datos JSON
    $json = file_get_contents('php://input');
    $data = json_decode($json, true);
    
    // Validar que los datos existan
    if (!isset($data['fullName']) || !isset($data['email']) || !isset($data['requestReason'])) {
        echo json_encode([
            'success' => false,
            'message' => 'Datos incompletos'
        ]);
        exit;
    }
    
    // Preparar la consulta SQL
    $sql = "INSERT INTO solicitudes_historial (nombre_completo, email, razon_solicitud, fecha_solicitud) 
            VALUES (:fullName, :email, :requestReason, NOW())";
    
    $stmt = $pdo->prepare($sql);
    
    // Ejecutar la consulta
    $stmt->execute([
        ':fullName' => $data['fullName'],
        ':email' => $data['email'],
        ':requestReason' => $data['requestReason']
    ]);
    
    // Respuesta exitosa
    echo json_encode([
        'success' => true,
        'message' => 'Solicitud enviada correctamente. Te contactaremos pronto al correo proporcionado.'
    ]);
    
} catch(PDOException $e) {
    // Error de base de datos
    echo json_encode([
        'success' => false,
        'message' => 'Error en la base de datos: ' . $e->getMessage()
    ]);
}
?>