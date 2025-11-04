// URL del endpoint de la API
const API_URL = '/milugarseguro/api/citas.php';

// Variable para evitar envíos múltiples
let enviando = false;

// Horarios disponibles en el sistema
const HORARIOS_SISTEMA = [
    { valor: "08:00:00", texto: "08:00 AM" },
    { valor: "09:00:00", texto: "09:00 AM" },
    { valor: "10:00:00", texto: "10:00 AM" },
    { valor: "11:00:00", texto: "11:00 AM" },
    { valor: "14:00:00", texto: "02:00 PM" },
    { valor: "15:00:00", texto: "03:00 PM" },
    { valor: "16:00:00", texto: "04:00 PM" },
    { valor: "17:00:00", texto: "05:00 PM" }
];

// Inicialización cuando el DOM está listo
function inicializarFormulario() {
    console.log('🚀 Iniciando aplicación de citas...');
    
    const form = document.getElementById("formCita");
    const fechaInput = document.getElementById("fecha");
    const horaSelect = document.getElementById("hora");
    
    if (!form || !fechaInput || !horaSelect) {
        console.error('❌ No se encontraron elementos del formulario');
        console.log('Form:', form);
        console.log('Fecha:', fechaInput);
        console.log('Hora:', horaSelect);
        return;
    }
    
    console.log('✅ Elementos encontrados');
    
    // Establecer fecha mínima
    const hoy = new Date().toISOString().split('T')[0];
    fechaInput.min = hoy;
    console.log('📅 Fecha mínima:', hoy);

    // Múltiples listeners para capturar el cambio de fecha
    fechaInput.addEventListener('change', function(e) {
        console.log('🔔 EVENTO CHANGE disparado');
        console.log('Fecha seleccionada:', this.value);
        if (this.value) {
            cargarHorariosDisponibles(this.value);
        }
    });

    fechaInput.addEventListener('blur', function(e) {
        console.log('🔔 EVENTO BLUR disparado');
        console.log('Fecha en blur:', this.value);
        if (this.value) {
            cargarHorariosDisponibles(this.value);
        }
    });

    fechaInput.addEventListener('input', function(e) {
        console.log('🔔 EVENTO INPUT disparado');
        console.log('Valor actual:', this.value);
        if (this.value && this.value.length === 10) {
            cargarHorariosDisponibles(this.value);
        }
    });

    // Click en el input (para debug)
    fechaInput.addEventListener('click', function() {
        console.log('🖱️ Click en fecha input');
    });

    // Listener del formulario
    form.addEventListener("submit", async function(event) {
        event.preventDefault();
        event.stopPropagation();

        if (enviando) {
            console.log('⏳ Solicitud en proceso...');
            return;
        }

        const nombre = document.getElementById("nombre").value.trim();
        const identificacion = document.getElementById("identificacion").value.trim();
        const fecha = fechaInput.value;
        const hora = horaSelect.value;
        const tipoConsulta = document.getElementById("tipoConsulta").value;

        console.log('📝 Datos del formulario:', { nombre, identificacion, fecha, hora, tipoConsulta });

        if (!nombre || !identificacion || !fecha || !hora || !tipoConsulta) {
            alert("❌ Por favor completa todos los campos.");
            return;
        }

        if (fecha < hoy) {
            alert("❌ No puedes agendar citas en fechas pasadas.");
            return;
        }

        const citaData = {
            identificacion: identificacion,
            fecha: fecha,
            hora: hora,
            motivo: `Consulta ${tipoConsulta} - Paciente: ${nombre}`
        };

        try {
            enviando = true;
            const submitBtn = form.querySelector('button[type="submit"]');
            submitBtn.disabled = true;
            submitBtn.textContent = 'Agendando...';

            console.log('📤 Enviando cita:', citaData);

            const response = await fetch(API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(citaData),
                credentials: 'same-origin'
            });

            console.log('📡 Status:', response.status);
            
            const result = await response.json();
            console.log('📥 Respuesta:', result);

            if (result.success) {
                console.log('✅ CITA AGENDADA');
                
                alert(`✅ ¡Cita agendada con éxito!
                
📅 Fecha: ${formatearFecha(fecha)}
⏰ Hora: ${formatearHora(hora)}
👤 Paciente: ${nombre}
🆔 ID: #${result.cita_id}`);

                form.reset();
                horaSelect.innerHTML = '<option value="">-- Seleccione primero una fecha --</option>';
                horaSelect.disabled = true;
                
            } else {
                console.error('❌ Error:', result.error);
                alert(`❌ Error: ${result.error}`);
            }

        } catch (error) {
            console.error('❌ Error de conexión:', error);
            alert('❌ Error de conexión con el servidor.');
        } finally {
            enviando = false;
            const submitBtn = form.querySelector('button[type="submit"]');
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Agendar Cita';
            }
        }
    });
    
    console.log('✅ Formulario inicializado');
    
    // Test: Verificar cada 2 segundos el valor de fecha
    setInterval(function() {
        const valorFecha = fechaInput.value;
        if (valorFecha) {
            console.log('⏱️ Valor actual de fecha:', valorFecha);
        }
    }, 2000);
}

// Cargar horarios disponibles
async function cargarHorariosDisponibles(fecha) {
    console.log('🔍 ===== INICIANDO CARGA DE HORARIOS =====');
    console.log('📅 Fecha recibida:', fecha);
    
    const horaSelect = document.getElementById("hora");
    
    if (!horaSelect) {
        console.error('❌ No se encontró el select de hora');
        return;
    }
    
    horaSelect.innerHTML = '<option value="">⏳ Cargando...</option>';
    horaSelect.disabled = true;
    
    try {
        const url = `${API_URL}?fecha=${fecha}&estado=pendiente`;
        console.log('🌐 URL:', url);
        
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'same-origin'
        });
        
        console.log('📡 Status respuesta:', response.status);
        console.log('📡 Status OK?', response.ok);
        
        const result = await response.json();
        console.log('📥 Respuesta completa:', result);
        
        if (!result.success) {
            console.warn('⚠️ La API retornó success=false');
            if (result.mensaje) {
                console.warn('⚠️ Mensaje:', result.mensaje);
            }
            mostrarTodosLosHorarios(horaSelect);
            return;
        }
        
        const horasOcupadas = [];
        if (result.citas && Array.isArray(result.citas)) {
            result.citas.forEach(cita => {
                if (cita.hora) {
                    horasOcupadas.push(cita.hora);
                    console.log('⏰ Hora ocupada encontrada:', cita.hora);
                }
            });
        }
        
        console.log('📊 Total horas ocupadas:', horasOcupadas.length);
        console.log('📊 Horas ocupadas:', horasOcupadas);
        
        horaSelect.innerHTML = '<option value="">-- Seleccione un horario --</option>';
        
        let disponibles = 0;
        let ocupados = 0;
        
        HORARIOS_SISTEMA.forEach(horario => {
            const option = document.createElement('option');
            option.value = horario.valor;
            
            const estaOcupado = horasOcupadas.includes(horario.valor);
            
            if (estaOcupado) {
                option.textContent = `${horario.texto} ❌ (Ocupado)`;
                option.disabled = true;
                option.style.color = '#999';
                option.style.backgroundColor = '#f5f5f5';
                ocupados++;
            } else {
                option.textContent = `${horario.texto} ✅`;
                disponibles++;
            }
            
            horaSelect.appendChild(option);
        });
        
        horaSelect.disabled = false;
        
        console.log(`✅ ${disponibles} disponibles | ❌ ${ocupados} ocupados`);
        console.log('🔍 ===== FIN CARGA DE HORARIOS =====');
        
        if (disponibles === 0) {
            alert('⚠️ No hay horarios disponibles para esta fecha.');
        }
        
    } catch (error) {
        console.error('❌ ERROR AL CARGAR HORARIOS:', error);
        console.error('❌ Tipo de error:', error.name);
        console.error('❌ Mensaje:', error.message);
        console.error('❌ Stack:', error.stack);
        
        mostrarTodosLosHorarios(horaSelect);
        alert('⚠️ No se pudieron verificar horarios.');
    }
}

function mostrarTodosLosHorarios(horaSelect) {
    console.log('📋 Mostrando todos los horarios (fallback)');
    horaSelect.innerHTML = '<option value="">-- Seleccione un horario --</option>';
    HORARIOS_SISTEMA.forEach(horario => {
        const option = document.createElement('option');
        option.value = horario.valor;
        option.textContent = horario.texto;
        horaSelect.appendChild(option);
    });
    horaSelect.disabled = false;
}

function formatearFecha(fecha) {
    const [year, month, day] = fecha.split('-');
    return `${day}/${month}/${year}`;
}

function formatearHora(hora) {
    const [hours, minutes] = hora.split(':');
    const h = parseInt(hours);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${minutes} ${ampm}`;
}

function obtenerNombreConsulta(tipo) {
    const tipos = {
        'psicologica': 'Consulta psicológica',
        'seguimiento': 'Seguimiento',
        'evaluacion': 'Evaluación inicial',
        'urgencia': 'Urgencia'
    };
    return tipos[tipo] || tipo;
}

// Iniciar cuando el DOM esté listo
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicializarFormulario);
} else {
    inicializarFormulario();
}

// También intentar inicializar en window.onload por si acaso
window.addEventListener('load', function() {
    console.log('🔄 Window load event - verificando inicialización');
});