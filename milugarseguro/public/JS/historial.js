// Efectos visuales en los inputs
const inputs = document.querySelectorAll('input, textarea');
inputs.forEach(input => {
    input.addEventListener('focus', function() {
        this.style.borderColor = '#80d4e0';
    });
   
    input.addEventListener('blur', function() {
        if (!this.value) {
            this.style.borderColor = '#e0e0e0';
        }
    });
});

// Manejo del formulario - UN SOLO EVENT LISTENER
document.getElementById('medicalHistoryForm').addEventListener('submit', function(e) {
    e.preventDefault();
   
    const fullName = document.getElementById('fullName').value;
    const email = document.getElementById('email').value;
    const requestReason = document.getElementById('requestReason').value;
   
    // Validación de campos
    if (!fullName || !email || !requestReason) {
        alert('Por favor, completa todos los campos.');
        return;
    }
    
    // Mostrar indicador de carga
    const btnSubmit = document.querySelector('.btn-submit');
    const textoOriginal = btnSubmit.textContent;
    btnSubmit.textContent = 'Enviando...';
    btnSubmit.disabled = true;
    
    // Enviar datos al servidor PHP
    fetch('../../api/guardar_historial.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            fullName: fullName,
            email: email,
            requestReason: requestReason
        })
    })
    .then(response => {
        console.log('Status:', response.status);
        return response.json();
    })
    .then(data => {
        console.log('Respuesta del servidor:', data);
        if (data.success) {
            alert('✓ ' + data.message);
            document.getElementById('medicalHistoryForm').reset();
        } else {
            alert('✗ Error: ' + data.message);
        }
    })
    .catch(error => {
        console.error('Error completo:', error);
        alert('Error al enviar la solicitud. Por favor, intenta de nuevo.');
    })
    .finally(() => {
        // Restaurar botón
        btnSubmit.textContent = textoOriginal;
        btnSubmit.disabled = false;
    });
});