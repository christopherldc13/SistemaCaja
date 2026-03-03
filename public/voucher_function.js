
// VOUCHER PROFESIONAL (Formato Impresora Térmica)
function showVoucher(data) {
    const modal = document.getElementById('voucher-modal');
    const content = document.getElementById('voucher-content');

    const now = new Date();
    const fecha = now.toLocaleDateString('es-DO', { year: 'numeric', month: '2-digit', day: '2-digit' });
    const hora = now.toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    // Función helper para alinear texto a la derecha
    const alignRight = (label, value, totalWidth = 42) => {
        const fullText = label + value;
        const spaces = totalWidth - fullText.length;
        return label + ' '.repeat(Math.max(spaces, 1)) + value;
    };

    const centerText = (text, width = 42) => {
        const spaces = Math.floor((width - text.length) / 2);
        return ' '.repeat(Math.max(spaces, 0)) + text;
    };

    const doubleLine = '='.repeat(42);
    const singleLine = '-'.repeat(42);

    // Sección RNC (solo para B01)
    let rncSection = '';
    if (data.tipo_ncf === 'B01') {
        rncSection = `
${singleLine}
${alignRight('RNC Empresa: ', '402-001743')}
${alignRight('RNC Cliente: ', data.rnc_cliente || 'N/A')}`;
    }

    // Construir detalles con formato mejorado
    let detallesFormatted = '';
    data.detalles.forEach(d => {
        const parts = d.split(':');
        if (parts.length === 2) {
            const label = parts[0].trim() + ':';
            const value = parts[1].trim();

            // Verificar si contiene emojis (Faltante/Sobrante/Cuadrado)
            if (value.includes('❌') || value.includes('✅')) {
                // Para diferencias, mostrar completo
                detallesFormatted += `\n${centerText(value)}`;
            } else {
                // Para montos normales, alinear a la derecha
                detallesFormatted += `\n${alignRight(label, value)}`;
            }
        } else {
            detallesFormatted += `\n${d}`;
        }
    });

    content.innerHTML = `
        <div style="
            width: 320px;
            background: white;
            color: black;
            font-family: 'Courier New', Courier, monospace;
            font-size: 13px;
            line-height: 1.5;
            padding: 15px 10px;
            margin: 0 auto;
        ">
            <pre style="margin: 0; white-space: pre; font-family: inherit; font-size: inherit;">
${centerText('╔════════════════════════════════════════╗')}
${centerText('║      BANCO INFOTEP                   ║')}
${centerText('║      RNC: 402-001743                 ║')}
${centerText('╚════════════════════════════════════════╝')}

${centerText('Av. Principal #123')}
${centerText('Tel: (809) 555-1234')}
${doubleLine}
${centerText(data.tipo)}
${doubleLine}
${alignRight('Fecha: ', fecha)}
${alignRight('Hora: ', hora)}${rncSection}
${singleLine}${detallesFormatted}
${doubleLine}
${centerText('*** GRACIAS POR SU PREFERENCIA ***')}
${centerText('www.bancoinfotep.com')}
${centerText('Sistema de Caja v1.0')}
            </pre>
        </div>
    `;
    modal.style.display = 'flex';
}

// Función de impresión
function printVoucher() {
    window.print();
}
