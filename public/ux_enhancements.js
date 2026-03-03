// =============================================
// MEJORAS PROFESIONALES - UTILIDADES UX
// =============================================

// Loading state para botones
function setButtonLoading(button, loading = true) {
    if (loading) {
        button.dataset.originalText = button.innerHTML;
        button.classList.add('loading');
        button.disabled = true;
    } else {
        button.innerHTML = button.dataset.originalText;
        button.classList.remove('loading');
        button.disabled = false;
    }
}

// Animación de números (counter)
function animateValue(element, start, end, duration = 1000) {
    if (!element) return;

    const range = end - start;
    const increment = range / (duration / 16); // 60fps
    let current = start;

    const timer = setInterval(() => {
        current += increment;
        if ((increment > 0 && current >= end) || (increment < 0 && current <= end)) {
            current = end;
            clearInterval(timer);
        }

        // Format as currency if it looks like money
        if (element.textContent.includes('DOP') || element.textContent.includes('$')) {
            element.textContent = formatCurrency(current);
        } else {
            element.textContent = Math.round(current);
        }
    }, 16);
}

// Smooth transitions entre módulos
function switchModule(moduleId) {
    const allModules = document.querySelectorAll('.module');
    const targetModule = document.getElementById(`${moduleId}-module`);

    // Fade out current
    allModules.forEach(mod => {
        if (mod.style.display !== 'none') {
            mod.style.opacity = '0';
            setTimeout(() => {
                mod.style.display = 'none';
                mod.classList.remove('active');
            }, 200);
        }
    });

    // Fade in target
    setTimeout(() => {
        if (targetModule) {
            targetModule.style.display = 'block';
            targetModule.style.opacity = '0';
            setTimeout(() => {
                targetModule.style.opacity = '1';
                targetModule.classList.add('active');
            }, 50);
        }
    }, 250);
}

// Confirmar con animación
function confirmAction(message) {
    // Podríamos hacer un modal personalizado aquí
    // Por ahora usamos el nativo
    return confirm(message);
}

// Agregar efecto ripple a botones
function addRippleEffect(event) {
    const button = event.currentTarget;
    const ripple = document.createElement('span');
    const rect = button.getBoundingClientRect();

    ripple.style.position = 'absolute';
    ripple.style.borderRadius = '50%';
    ripple.style.background = 'rgba(255, 255, 255, 0.5)';
    ripple.style.width = ripple.style.height = Math.max(rect.width, rect.height) + 'px';
    ripple.style.left = event.clientX - rect.left - ripple.offsetWidth / 2 + 'px';
    ripple.style.top = event.clientY - rect.top - ripple.offsetHeight / 2 + 'px';
    ripple.style.animation = 'ripple 0.6s ease-out';
    ripple.style.pointerEvents = 'none';

    button.style.position = 'relative';
    button.style.overflow = 'hidden';
    button.appendChild(ripple);

    setTimeout(() => ripple.remove(), 600);
}

// CSS para ripple
const rippleStyle = document.createElement('style');
rippleStyle.textContent = `
@keyframes ripple {
    to {
        transform: scale(4);
        opacity: 0;
    }
}
`;
document.head.appendChild(rippleStyle);

// Aplicar ripple a todos los botones
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.btn').forEach(btn => {
        btn.addEventListener('click', addRippleEffect);
    });
});

// Validación visual de inputs
function validateInput(input, isValid) {
    if (isValid) {
        input.style.borderColor = 'var(--success-color)';
        input.style.boxShadow = '0 0 0 3px rgba(16, 185, 129, 0.1)';
    } else {
        input.style.borderColor = 'var(--danger-color)';
        input.style.boxShadow = '0 0 0 3px rgba(239, 68, 68, 0.1)';
    }
}

// Auto-ocultar mensajes después de tiempo
function autoHideElement(element, delay = 3000) {
    setTimeout(() => {
        element.style.opacity = '0';
        element.style.transform = 'translateY(-10px)';
        setTimeout(() => element.remove(), 300);
    }, delay);
}

// Skeleton loader para cards
function createSkeletonCard() {
    const skeleton = document.createElement('div');
    skeleton.className = 'stat-card';
    skeleton.innerHTML = `
        <div style="width: 100%; height: 80px; background: linear-gradient(90deg, rgba(255,255,255,0.05) 25%, rgba(255,255,255,0.1) 50%, rgba(255,255,255,0.05) 75%); background-size: 200% 100%; animation: skeleton-loading 1.5s infinite;"></div>
    `;
    return skeleton;
}

// CSS para skeleton
const skeletonStyle = document.createElement('style');
skeletonStyle.textContent = `
@keyframes skeleton-loading {
    0% { background-position: 200% 0; }
    100% { background-position: -200% 0; }
}
`;
document.head.appendChild(skeletonStyle);

// Mejorar tooltips
function initTooltips() {
    document.querySelectorAll('[data-tooltip]').forEach(el => {
        el.addEventListener('mouseenter', (e) => {
            const tooltip = document.createElement('div');
            tooltip.className = 'custom-tooltip';
            tooltip.textContent = el.dataset.tooltip;
            document.body.appendChild(tooltip);

            const rect = el.getBoundingClientRect();
            tooltip.style.left = rect.left + (rect.width / 2) - (tooltip.offsetWidth / 2) + 'px';
            tooltip.style.top = rect.top - tooltip.offsetHeight - 8 + 'px';

            el.dataset.tooltipId = 'tooltip-' + Date.now();
            tooltip.id = el.dataset.tooltipId;
        });

        el.addEventListener('mouseleave', (e) => {
            const tooltip = document.getElementById(el.dataset.tooltipId);
            if (tooltip) tooltip.remove();
        });
    });
}
