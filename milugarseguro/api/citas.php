<?php
/**
 * api/citas.php - Endpoint de Gestión de Citas
 * Ubicación: C:\xampp\htdocs\milugarseguro\api\citas.php
 * MODIFICADO: Acceso extendido para estudiantes y docentes
 */

session_start();
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=UTF-8');

// Manejar preflight OPTIONS
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Verificar que el usuario esté autenticado
if (!isset($_SESSION['usuario_id'])) {
    http_response_code(401);
    echo json_encode([
        'success' => false,
        'mensaje' => 'Sesión no válida. Por favor inicie sesión.'
    ], JSON_UNESCAPED_UNICODE);
    exit();
}

// Datos del usuario autenticado
$usuario_autenticado_id = $_SESSION['usuario_id'];
$usuario_autenticado_rol = $_SESSION['usuario_rol'] ?? 'paciente';

require_once __DIR__ . '/../config/database.php';

// ===================================================================
// FUNCIÓN: Obtener Citas (MODIFICADA PARA INCLUIR ESTUDIANTES Y DOCENTES)
// ===================================================================
function obtenerCitas($usuario_autenticado_id, $usuario_autenticado_rol) {
    $pdo = getConnection();
    
    if (!$pdo) {
        return ['success' => false, 'error' => 'Error de conexión'];
    }
    
    try {
        // Parámetros de consulta
        $todas = isset($_GET['todas']) && $_GET['todas'] == '1';
        $psicologa_id = isset($_GET['psicologa_id']) ? $_GET['psicologa_id'] : null;
        $estado = isset($_GET['estado']) ? $_GET['estado'] : null;
        $fecha = isset($_GET['fecha']) ? $_GET['fecha'] : null;
        
        // 🔑 REGLA DE SEGURIDAD AMPLIADA
        // Roles que pueden ver todas las citas (solo lectura para estudiantes/docentes)
        $puede_ver_todas = in_array($usuario_autenticado_rol, [
            'psicologa', 
            'administrador',
            'estudiante',  // 🆕 AGREGADO
            'docente'      // 🆕 AGREGADO
        ]);
        
        // Solo admin y psicóloga pueden editar
        $puede_editar = in_array($usuario_autenticado_rol, ['psicologa', 'administrador']);
        
        // Construir consulta SQL
        $sql = "SELECT 
                    c.id,
                    c.fecha,
                    c.hora,
                    c.motivo,
                    c.estado,
                    c.notas,
                    c.usuario_id,
                    u.nombre_completo as paciente_nombre,
                    u.email as paciente_email,
                    u.identificacion as paciente_identificacion,
                    p.nombre_completo as psicologa_nombre
                FROM citas c
                INNER JOIN usuarios u ON c.usuario_id = u.id
                LEFT JOIN usuarios p ON c.psicologa_id = p.id
                WHERE 1=1";
        
        $params = [];
        
        // 🆕 LÓGICA ACTUALIZADA
        if ($puede_ver_todas && $todas) {
            // Admin/Psicóloga/Estudiante/Docente ven TODAS las citas
            if ($estado) {
                $sql .= " AND c.estado = ?";
                $params[] = $estado;
            } else {
                $sql .= " AND c.estado = 'pendiente'";
            }
            error_log("👁️ Usuario $usuario_autenticado_rol cargando todas las citas con estado: " . ($estado ?: 'pendiente'));
        } else {
            // Pacientes solo ven sus propias citas
            $sql .= " AND c.usuario_id = ?";
            $params[] = $usuario_autenticado_id;
            
            if ($estado) {
                $sql .= " AND c.estado = ?";
                $params[] = $estado;
            } else {
                $sql .= " AND c.estado = 'pendiente'";
            }
            error_log("👤 Paciente cargando sus citas con estado: " . ($estado ?: 'pendiente'));
        }
        
        // Filtros adicionales
        if ($psicologa_id && $puede_editar) {
            $sql .= " AND c.psicologa_id = ?";
            $params[] = $psicologa_id;
        }
        
        if ($fecha) {
            $sql .= " AND c.fecha = ?";
            $params[] = $fecha;
        }
        
        $sql .= " ORDER BY c.fecha ASC, c.hora ASC";
        
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        
        $citas = $stmt->fetchAll();
        
        error_log("✅ Citas cargadas: " . count($citas) . " (Rol: $usuario_autenticado_rol)");
        
        return [
            'success' => true,
            'citas' => $citas,
            'total' => count($citas),
            'puede_editar' => $puede_editar  // 🆕 Indicar si puede editar
        ];
        
    } catch (PDOException $e) {
        error_log("❌ Error al obtener citas: " . $e->getMessage());
        return ['success' => false, 'error' => 'Error al obtener citas'];
    }
}

// ===================================================================
// FUNCIÓN: Crear Nueva Cita
// ===================================================================
function crearCita($data) {
    $pdo = getConnection();
    
    if (!$pdo) {
        return ['success' => false, 'error' => 'Error de conexión a la base de datos'];
    }
    
    if (empty($data->identificacion) || empty($data->fecha) || empty($data->hora)) {
        return ['success' => false, 'error' => 'Datos incompletos (identificacion, fecha y hora son requeridos)'];
    }
    
    try {
        // BUSCAR usuario por IDENTIFICACIÓN
        $stmt = $pdo->prepare("SELECT id, nombre_completo FROM usuarios WHERE identificacion = ?");
        $stmt->execute([$data->identificacion]);
        $usuario = $stmt->fetch();
        
        if (!$usuario) {
            return [
                'success' => false, 
                'error' => 'Usuario no encontrado con identificación: ' . $data->identificacion . '. Debe estar registrado en el sistema.'
            ];
        }
        
        $usuario_id = $usuario['id'];
        
        // Verificar conflicto de horario
        $stmt = $pdo->prepare(
            "SELECT id FROM citas 
             WHERE fecha = ? AND hora = ? 
             AND estado = 'pendiente'"
        );
        $stmt->execute([$data->fecha, $data->hora]);
        
        if ($stmt->fetch()) {
            return [
                'success' => false,
                'error' => 'Ya existe una cita en ese horario. Por favor, selecciona otra hora.'
            ];
        }
        
        // Insertar nueva cita
        $sql = "INSERT INTO citas 
                (usuario_id, psicologa_id, fecha, hora, motivo, estado) 
                VALUES (?, ?, ?, ?, ?, 'pendiente')";
        
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            $usuario_id,
            isset($data->psicologa_id) ? $data->psicologa_id : null,
            $data->fecha,
            $data->hora,
            isset($data->motivo) ? $data->motivo : null
        ]);
        
        $citaId = $pdo->lastInsertId();
        
        error_log("✅ Cita creada: ID=$citaId, Usuario=$usuario_id, Fecha={$data->fecha} {$data->hora}");
        
        return [
            'success' => true,
            'message' => 'Cita creada exitosamente',
            'cita_id' => $citaId,
            'usuario_id' => $usuario_id,
            'paciente_nombre' => $usuario['nombre_completo']
        ];
        
    } catch (PDOException $e) {
        error_log("❌ Error al crear cita: " . $e->getMessage());
        return ['success' => false, 'error' => 'Error al crear cita: ' . $e->getMessage()];
    }
}

// ===================================================================
// FUNCIÓN: Actualizar Cita
// ===================================================================
function actualizarCita($data, $usuario_autenticado_rol) {
    $pdo = getConnection();
    
    if (!$pdo) {
        return ['success' => false, 'error' => 'Error de conexión'];
    }
    
    if (empty($data->id)) {
        return ['success' => false, 'error' => 'ID de cita requerido'];
    }
    
    // 🔒 Verificar permisos de edición
    $puede_editar = in_array($usuario_autenticado_rol, ['psicologa', 'administrador']);
    if (!$puede_editar) {
        return ['success' => false, 'error' => 'No tienes permisos para editar citas'];
    }
    
    try {
        $stmt = $pdo->prepare("SELECT id, estado FROM citas WHERE id = ?");
        $stmt->execute([$data->id]);
        $cita_actual = $stmt->fetch();
        
        if (!$cita_actual) {
            return ['success' => false, 'error' => 'Cita no encontrada'];
        }
        
        $camposActualizar = [];
        $params = [];
        
        if (isset($data->psicologa_id)) {
            $camposActualizar[] = "psicologa_id = ?";
            $params[] = $data->psicologa_id;
        }
        
        if (isset($data->fecha)) {
            $camposActualizar[] = "fecha = ?";
            $params[] = $data->fecha;
        }
        
        if (isset($data->hora)) {
            $camposActualizar[] = "hora = ?";
            $params[] = $data->hora;
        }
        
        if (isset($data->motivo)) {
            $camposActualizar[] = "motivo = ?";
            $params[] = $data->motivo;
        }
        
        if (isset($data->estado)) {
            $camposActualizar[] = "estado = ?";
            $params[] = $data->estado;
            if (in_array($data->estado, ['completada', 'cancelada'])) {
                error_log("🔄 Cita ID {$data->id} marcada como {$data->estado} - Se ocultará del calendario");
            }
        }
        
        if (isset($data->notas)) {
            $camposActualizar[] = "notas = ?";
            $params[] = $data->notas;
        }
        
        if (empty($camposActualizar)) {
            return ['success' => false, 'error' => 'No hay datos para actualizar'];
        }
        
        $params[] = $data->id;
        $sql = "UPDATE citas SET " . implode(", ", $camposActualizar) . " WHERE id = ?";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        
        return [
            'success' => true,
            'message' => 'Cita actualizada exitosamente'
        ];
        
    } catch (PDOException $e) {
        error_log("❌ Error al actualizar cita: " . $e->getMessage());
        return ['success' => false, 'error' => 'Error al actualizar cita: ' . $e->getMessage()];
    }
}

// ===================================================================
// FUNCIÓN: Eliminar Cita
// ===================================================================
function eliminarCita($id, $usuario_autenticado_rol) {
    $pdo = getConnection();
    
    if (!$pdo) {
        return ['success' => false, 'error' => 'Error de conexión'];
    }
    
    if (empty($id)) {
        return ['success' => false, 'error' => 'ID de cita requerido'];
    }
    
    // 🔒 Verificar permisos de eliminación
    $puede_eliminar = in_array($usuario_autenticado_rol, ['psicologa', 'administrador']);
    if (!$puede_eliminar) {
        return ['success' => false, 'error' => 'No tienes permisos para eliminar citas'];
    }
    
    try {
        $stmt = $pdo->prepare("SELECT id FROM citas WHERE id = ?");
        $stmt->execute([$id]);
        if (!$stmt->fetch()) {
            return ['success' => false, 'error' => 'Cita no encontrada'];
        }
        
        $stmt = $pdo->prepare("DELETE FROM citas WHERE id = ?");
        $stmt->execute([$id]);
        
        error_log("🗑️ Cita ID $id eliminada permanentemente");
        
        return [
            'success' => true,
            'message' => 'Cita eliminada exitosamente'
        ];
        
    } catch (PDOException $e) {
        error_log("❌ Error al eliminar cita: " . $e->getMessage());
        return ['success' => false, 'error' => 'Error al eliminar cita: ' . $e->getMessage()];
    }
}

// ===================================================================
// PROCESAMIENTO DE LA SOLICITUD
// ===================================================================

$method = $_SERVER['REQUEST_METHOD'];
$response = [];

try {
    switch ($method) {
        case 'GET':
            $response = obtenerCitas($usuario_autenticado_id, $usuario_autenticado_rol);
            break;
            
        case 'POST':
            $rawData = file_get_contents('php://input');
            $data = json_decode($rawData);
            if (json_last_error() !== JSON_ERROR_NONE) {
                http_response_code(400);
                $response = ['success' => false, 'error' => 'JSON inválido: ' . json_last_error_msg()];
            } else {
                $response = crearCita($data);
            }
            break;
            
        case 'PUT':
            $rawData = file_get_contents('php://input');
            $data = json_decode($rawData);
            if (json_last_error() !== JSON_ERROR_NONE) {
                http_response_code(400);
                $response = ['success' => false, 'error' => 'JSON inválido'];
            } else {
                $response = actualizarCita($data, $usuario_autenticado_rol);
            }
            break;
            
        case 'DELETE':
            $id = isset($_GET['id']) ? $_GET['id'] : null;
            $response = eliminarCita($id, $usuario_autenticado_rol);
            break;
            
        default:
            http_response_code(405);
            $response = ['success' => false, 'error' => 'Método no permitido'];
            break;
    }
} catch (Exception $e) {
    error_log("❌ Error general en citas.php: " . $e->getMessage());
    http_response_code(500);
    $response = ['success' => false, 'error' => 'Error interno del servidor'];
}

http_response_code($response['success'] ? 200 : 400);
echo json_encode($response, JSON_UNESCAPED_UNICODE);
?>