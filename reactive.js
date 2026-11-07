document.addEventListener('DOMContentLoaded', () => {
    const targets = '.summary-card, .metric-card, .contact-card, .glass, .form-card, .form-grid';
    const glassCards = document.querySelectorAll(targets);

    glassCards.forEach(card => {
        card.addEventListener('mousemove', (e) => {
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

        card.addEventListener('mouseleave', () => {
            card.style.setProperty('--mouse-opacity', '0');
            const wave = card.querySelector('.glass-ripple');
            if (wave) wave.remove();
        });
    });
});
