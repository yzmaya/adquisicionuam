// Estado Global
let proveedores = [];
let currentEvalId = null;

// Instancias de Gráficas
let radarChartInst = null;
let doughnutChartInst = null;

// Inicialización
document.addEventListener('DOMContentLoaded', () => {
    loadData();
    showSection('dashboard');
    setupCSVUpload();
});

// Navegación
function showSection(sectionId) {
    document.getElementById('section-dashboard').classList.add('d-none');
    document.getElementById('section-proveedores').classList.add('d-none');
    
    document.getElementById('tab-dashboard').classList.remove('active', 'fw-bold');
    document.getElementById('tab-proveedores').classList.remove('active', 'fw-bold');

    document.getElementById(`section-${sectionId}`).classList.remove('d-none');
    document.getElementById(`tab-${sectionId}`).classList.add('active', 'fw-bold');

    if (sectionId === 'dashboard') {
        updateDashboard();
    } else {
        renderTable();
    }
}

// Carga de Datos desde LocalStorage
function loadData() {
    const data = localStorage.getItem('evalProData');
    if (data) {
        proveedores = JSON.parse(data);
    } else {
        proveedores = [];
    }
}

function saveData() {
    localStorage.setItem('evalProData', JSON.stringify(proveedores));
    updateDashboard();
    renderTable();
}

function clearData() {
    Swal.fire({
        title: '¿Estás seguro?',
        text: "¡Se borrarán todos los proveedores y evaluaciones!",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#EF4444',
        cancelButtonColor: '#6B7280',
        confirmButtonText: 'Sí, borrar todo',
        cancelButtonText: 'Cancelar'
    }).then((result) => {
        if (result.isConfirmed) {
            proveedores = [];
            saveData();
            Swal.fire('Borrado!', 'Los datos han sido eliminados.', 'success');
        }
    });
}

// Parseo de CSV
function setupCSVUpload() {
    const fileInput = document.getElementById('csvFileInput');
    fileInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (!file) return;

        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: function(results) {
                const data = results.data;
                let added = 0;
                
                data.forEach(row => {
                    // Buscar columnas que parezcan nombre y correo (insensible a mayúsculas)
                    const keys = Object.keys(row);
                    const nameKey = keys.find(k => k.toLowerCase().includes('nombre') || k.toLowerCase().includes('name') || k.toLowerCase().includes('proveedor'));
                    const emailKey = keys.find(k => k.toLowerCase().includes('correo') || k.toLowerCase().includes('email') || k.toLowerCase().includes('mail'));

                    if (nameKey && emailKey) {
                        const nombre = row[nameKey].trim();
                        const correo = row[emailKey].trim();
                        
                        if (nombre && correo) {
                            // Evitar duplicados por correo
                            if (!proveedores.find(p => p.correo === correo)) {
                                proveedores.push({
                                    id: Date.now() + Math.random().toString(36).substr(2, 9),
                                    nombre: nombre,
                                    correo: correo,
                                    evaluacion: null, // Aún no evaluado
                                    score: null,
                                    semaforo: null
                                });
                                added++;
                            }
                        }
                    }
                });

                fileInput.value = ''; // Reset
                saveData();
                
                Swal.fire({
                    title: '¡Carga Exitosa!',
                    text: `Se agregaron ${added} proveedores nuevos.`,
                    icon: 'success'
                });
                
                if (!document.getElementById('section-proveedores').classList.contains('d-none')) {
                    renderTable();
                }
            },
            error: function(err) {
                Swal.fire('Error', 'No se pudo leer el archivo CSV. Verifica el formato.', 'error');
            }
        });
    });
}

// Renderizado de Tabla
function renderTable() {
    const tbody = document.getElementById('proveedoresTableBody');
    const emptyState = document.getElementById('emptyState');
    
    tbody.innerHTML = '';
    
    if (proveedores.length === 0) {
        emptyState.classList.remove('d-none');
        tbody.parentElement.classList.add('d-none');
        return;
    }
    
    emptyState.classList.add('d-none');
    tbody.parentElement.classList.remove('d-none');

    proveedores.forEach(p => {
        const row = document.createElement('tr');
        
        // Semáforo Config
        let badgeHtml = '<span class="status-badge status-none"><i class="fa-solid fa-minus"></i> N/A</span>';
        let scoreHtml = '<span class="text-muted">-</span>';
        let actionsHtml = `<button class="btn btn-sm btn-primary" onclick="openEvalModal('${p.id}')">Evaluar</button>`;

        if (p.semaforo) {
            scoreHtml = `<span class="fw-bold">${p.score.toFixed(1)}%</span>`;
            if (p.semaforo === 'verde') {
                badgeHtml = '<span class="status-badge status-green"><i class="fa-solid fa-check-circle"></i> Excelente</span>';
            } else if (p.semaforo === 'amarillo') {
                badgeHtml = '<span class="status-badge status-yellow"><i class="fa-solid fa-exclamation-triangle"></i> Regular</span>';
            } else if (p.semaforo === 'rojo') {
                badgeHtml = '<span class="status-badge status-red"><i class="fa-solid fa-times-circle"></i> Crítico</span>';
            }

            // Si es amarillo o rojo, agregar botón de notificar
            if (p.semaforo === 'amarillo' || p.semaforo === 'rojo') {
                const subject = encodeURIComponent("Resultado de Evaluación Trimestral de Proveedores");
                const body = encodeURIComponent(`Estimado proveedor ${p.nombre},\n\nLe informamos que su evaluación trimestral resultó con un nivel ${p.semaforo.toUpperCase()} (${p.score.toFixed(1)}%).\n\nSe han detectado áreas de oportunidad importantes que requieren su atención para poder seguir colaborando. Por favor, póngase en contacto con nosotros a la brevedad para discutir los planes de mejora.\n\nAtentamente,\nDepartamento de Adquisiciones`);
                const mailto = `mailto:${p.correo}?subject=${subject}&body=${body}`;
                
                actionsHtml = `
                    <button class="btn btn-sm btn-outline-primary me-2" onclick="openEvalModal('${p.id}')"><i class="fa-solid fa-pen"></i></button>
                    <a href="${mailto}" class="btn btn-sm btn-warning" title="Enviar Notificación">
                        <i class="fa-solid fa-envelope"></i> Notificar
                    </a>
                `;
            } else {
                actionsHtml = `<button class="btn btn-sm btn-outline-primary" onclick="openEvalModal('${p.id}')"><i class="fa-solid fa-pen"></i> Editar</button>`;
            }
        }

        row.innerHTML = `
            <td class="ps-4 fw-medium">${p.nombre}</td>
            <td class="text-muted">${p.correo}</td>
            <td class="text-center">${scoreHtml}</td>
            <td class="text-center">${badgeHtml}</td>
            <td class="text-end pe-4">${actionsHtml}</td>
        `;
        tbody.appendChild(row);
    });
}

// Modal de Evaluación
function openEvalModal(id) {
    const proveedor = proveedores.find(p => p.id === id);
    if (!proveedor) return;

    currentEvalId = id;
    document.getElementById('evalProvName').innerText = proveedor.nombre;

    // Cargar valores existentes o default (3)
    const ev = proveedor.evaluacion || { calidad: 3, entrega: 3, costo: 3, servicio: 3 };
    
    document.getElementById('r-calidad').value = ev.calidad;
    document.getElementById('r-entrega').value = ev.entrega;
    document.getElementById('r-costo').value = ev.costo;
    document.getElementById('r-servicio').value = ev.servicio;

    ['calidad', 'entrega', 'costo', 'servicio'].forEach(updateVal);

    const modal = new bootstrap.Modal(document.getElementById('evalModal'));
    modal.show();
}

function updateVal(type) {
    const val = document.getElementById(`r-${type}`).value;
    document.getElementById(`val-${type}`).innerText = val;
    calculateTempScore();
}

function calculateTempScore() {
    const c = parseInt(document.getElementById('r-calidad').value);
    const e = parseInt(document.getElementById('r-entrega').value);
    const co = parseInt(document.getElementById('r-costo').value);
    const s = parseInt(document.getElementById('r-servicio').value);

    // Fórmulas: (valor / 5) * peso
    const score = ((c/5)*35) + ((e/5)*35) + ((co/5)*15) + ((s/5)*15);
    
    const resultEl = document.getElementById('evalResult');
    resultEl.innerText = `${score.toFixed(1)}%`;

    if (score >= 85) {
        resultEl.className = 'mb-0 fw-bold text-success';
    } else if (score >= 70) {
        resultEl.className = 'mb-0 fw-bold text-warning';
    } else {
        resultEl.className = 'mb-0 fw-bold text-danger';
    }
}

function saveEvaluation() {
    if (!currentEvalId) return;

    const pIndex = proveedores.findIndex(p => p.id === currentEvalId);
    if (pIndex === -1) return;

    const c = parseInt(document.getElementById('r-calidad').value);
    const e = parseInt(document.getElementById('r-entrega').value);
    const co = parseInt(document.getElementById('r-costo').value);
    const s = parseInt(document.getElementById('r-servicio').value);

    const score = ((c/5)*35) + ((e/5)*35) + ((co/5)*15) + ((s/5)*15);
    let semaforo = 'rojo';
    if (score >= 85) semaforo = 'verde';
    else if (score >= 70) semaforo = 'amarillo';

    proveedores[pIndex].evaluacion = { calidad: c, entrega: e, costo: co, servicio: s };
    proveedores[pIndex].score = score;
    proveedores[pIndex].semaforo = semaforo;

    saveData();
    
    bootstrap.Modal.getInstance(document.getElementById('evalModal')).hide();
    
    Swal.fire({
        title: 'Evaluación Guardada',
        text: `El proveedor obtuvo ${score.toFixed(1)}% (${semaforo.toUpperCase()})`,
        icon: 'success',
        timer: 2000,
        showConfirmButton: false
    });
}

// Dashboard Logic
function updateDashboard() {
    const total = proveedores.length;
    let verde = 0, amarillo = 0, rojo = 0;
    
    let sumCal = 0, sumEnt = 0, sumCos = 0, sumSer = 0;
    let evalCount = 0;

    proveedores.forEach(p => {
        if (p.semaforo === 'verde') verde++;
        if (p.semaforo === 'amarillo') amarillo++;
        if (p.semaforo === 'rojo') rojo++;

        if (p.evaluacion) {
            sumCal += p.evaluacion.calidad;
            sumEnt += p.evaluacion.entrega;
            sumCos += p.evaluacion.costo;
            sumSer += p.evaluacion.servicio;
            evalCount++;
        }
    });

    // Animar contadores (simple)
    document.getElementById('stat-total').innerText = total;
    document.getElementById('stat-verde').innerText = verde;
    document.getElementById('stat-amarillo').innerText = amarillo;
    document.getElementById('stat-rojo').innerText = rojo;

    // Actualizar gráficas
    updateCharts(verde, amarillo, rojo, sumCal, sumEnt, sumCos, sumSer, evalCount);
}

function updateCharts(v, a, r, c, e, co, s, count) {
    // Doughnut Chart
    const ctxDoughnut = document.getElementById('doughnutChart').getContext('2d');
    if (doughnutChartInst) doughnutChartInst.destroy();
    
    if (v === 0 && a === 0 && r === 0) {
        doughnutChartInst = new Chart(ctxDoughnut, {
            type: 'doughnut',
            data: { labels: ['Sin Datos'], datasets: [{ data: [1], backgroundColor: ['#E5E7EB'] }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
        });
    } else {
        doughnutChartInst = new Chart(ctxDoughnut, {
            type: 'doughnut',
            data: {
                labels: ['Excelentes', 'Regulares', 'Críticos'],
                datasets: [{
                    data: [v, a, r],
                    backgroundColor: ['#10B981', '#F59E0B', '#EF4444'],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '70%',
                plugins: { legend: { position: 'bottom' } }
            }
        });
    }

    // Radar Chart
    const ctxRadar = document.getElementById('radarChart').getContext('2d');
    if (radarChartInst) radarChartInst.destroy();

    const avgC = count > 0 ? (c / count) : 0;
    const avgE = count > 0 ? (e / count) : 0;
    const avgCo = count > 0 ? (co / count) : 0;
    const avgS = count > 0 ? (s / count) : 0;

    radarChartInst = new Chart(ctxRadar, {
        type: 'radar',
        data: {
            labels: ['Calidad', 'Entrega', 'Costo', 'Servicio'],
            datasets: [{
                label: 'Promedio Global (1-5)',
                data: [avgC, avgE, avgCo, avgS],
                backgroundColor: 'rgba(79, 70, 229, 0.2)',
                borderColor: '#4F46E5',
                pointBackgroundColor: '#4F46E5',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                r: {
                    angleLines: { color: 'rgba(0, 0, 0, 0.1)' },
                    grid: { color: 'rgba(0, 0, 0, 0.1)' },
                    pointLabels: { font: { family: 'Inter', size: 13, weight: '600' } },
                    ticks: { min: 0, max: 5, stepSize: 1, display: false }
                }
            }
        }
    });
}
