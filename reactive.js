document.addEventListener('DOMContentLoaded', () => {
    const targets = '.summary-card, .metric-card, .contact-card, .glass, .empty-state, .application-entry, .admin-stat, .application-card, .user-application-card, .form-card, .form-grid';

    document.addEventListener('mousemove', (e) => {
        const card = e.target.closest(targets);
        if (!card) return;

        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        card.style.setProperty('--mouse-x', `${(x / rect.width) * 100}%`);
        card.style.setProperty('--mouse-y', `${(y / rect.height) * 100}%`);
        card.style.setProperty('--mouse-opacity', '1');

        // Generate an active ripple drop pulse
        if (!card.querySelector('.glass-ripple')) {
            const ripple = document.createElement('div');
            ripple.className = 'glass-ripple';
            card.appendChild(ripple);
        }

        const wave = card.querySelector('.glass-ripple');
        wave.style.left = `${x}px`;
        wave.style.top = `${y}px`;
    });

    document.addEventListener('mouseout', (e) => {
        const card = e.target.closest(targets);
        if (!card) return;
        if (e.relatedTarget && card.contains(e.relatedTarget)) return;

        card.style.setProperty('--mouse-opacity', '0');
        const wave = card.querySelector('.glass-ripple');
        if (wave) wave.remove();
    });
});
