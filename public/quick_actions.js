// Quick Actions Handler
document.addEventListener('DOMContentLoaded', () => {
    // Quick Actions functionality
    setTimeout(() => {
        const quickActionButtons = document.querySelectorAll('.quick-action-btn');
        quickActionButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const module = btn.dataset.module;
                const navItem = document.querySelector(`.nav-item[data-module="${module}"]`);
                if (navItem) {
                    navItem.click();
                }
            });
        });
    }, 1000); // Wait for DOM to be fully loaded
});
