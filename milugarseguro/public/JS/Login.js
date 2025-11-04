/**
 * Login.js - Autenticación con redirección al index y función Recordar
 * Ubicación: /JS/Login.js
 */

const API_URL = '/milugarseguro/api/login.php';

function togglePasswordVisibility(inputId, iconId) {
    const passwordInput = document.getElementById(inputId);
    const toggleIcon = document.getElementById(iconId);

    if (!passwordInput || !toggleIcon) return;

    toggleIcon.addEventListener('click', () => {
        const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passwordInput.setAttribute('type', type);
        toggleIcon.classList.toggle('bx-show');
        toggleIcon.classList.toggle('bx-hide');
    });
}

// Cargar datos guardados al iniciar
function cargarDatosGuardados() {
    const recordar = localStorage.getItem('recordar');
    const datosGuardados = localStorage.getItem('datosLogin');
    
    if (recordar === 'true' && datosGuardados) {
        try {
            const datos = JSON.parse(datosGuardados);
            
            // Seleccionar los inputs por su posición en el formulario
            const inputs = document.querySelectorAll('.input-box input');
            const select = document.querySelector('.input-box select');
            const recordarCheckbox = document.getElementById('recordar');
            
            // inputs[0] = email
            // inputs[1] = identificación
            // inputs[2] = password (no lo llenamos)
            
            if (inputs[0] && datos.email) {
                inputs[0].value = datos.email;
            }
            
            if (inputs[1] && datos.identificacion) {
                inputs[1].value = datos.identificacion;
            }
            
            if (select && datos.rol) {
                select.value = datos.rol;
            }
            
            if (recordarCheckbox) {
                recordarCheckbox.checked = true;
            }
            
        } catch (error) {
            console.error('Error al restaurar datos:', error);
        }
    }
}

// Guardar o limpiar datos según el checkbox
function gestionarRecordar() {
    const recordarCheckbox = document.getElementById('recordar');
    
    if (!recordarCheckbox) return;
    
    if (recordarCheckbox.checked) {
        const inputs = document.querySelectorAll('.input-box input');
        const select = document.querySelector('.input-box select');
        
        const email = inputs[0]?.value || '';
        const identificacion = inputs[1]?.value || '';
        const rol = select?.value || '';
        
        // Guardar datos (SIN la contraseña por seguridad)
        const datosLogin = {
            email: email,
            identificacion: identificacion,
            rol: rol
        };
        
        localStorage.setItem('recordar', 'true');
        localStorage.setItem('datosLogin', JSON.stringify(datosLogin));
    } else {
        // Limpiar datos guardados
        localStorage.removeItem('recordar');
        localStorage.removeItem('datosLogin');
    }
}

async function handleLogin(event) {
    event.preventDefault();
    
    const inputs = document.querySelectorAll('.input-box input');
    const select = document.querySelector('.input-box select');
    
    const email = inputs[0].value;
    const identificacion = inputs[1].value;
    const password = inputs[2].value;
    const rol = select.value;
    
    if (!email || !identificacion || !password || !rol) {
        alert('Por favor complete todos los campos');
        return;
    }
    
    // GUARDAR DATOS ANTES de hacer la petición
    gestionarRecordar();
    
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: 'login',
                email: email,
                identificacion: identificacion,
                password: password,
                rol: rol
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            // Guardar usuario en sessionStorage
            sessionStorage.setItem('usuario', JSON.stringify(data.user));
            
            alert(`¡Bienvenido ${data.user.nombre_completo || data.user.nombre}!`);
            
            // SIEMPRE redirigir al index después del login
            window.location.href = '../index.html';
            
        } else {
            alert(data.error || 'Error al iniciar sesión');
        }
        
    } catch (error) {
        console.error('Error de conexión:', error);
        alert('Error de conexión. Verifica que XAMPP esté corriendo.');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    togglePasswordVisibility('password', 'togglePassword');
    
    // Cargar datos guardados si existen
    cargarDatosGuardados();
    
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
});