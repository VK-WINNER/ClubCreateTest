document.addEventListener('DOMContentLoaded', () => {
    const buttons = 'button, a[href]';
    // Exclude specific buttons from ripple effect
    const noRippleButtons = '#clearApplicationsButton, #togglePassword, .password-toggle';
    let activeTarget = null;

    const clearTarget = (target) => {
        if (!target) return;
        target.style.setProperty('--mouse-opacity', '0');
        const wave = target.querySelector('.ripple');
        if (wave) wave.remove();
    };

    document.addEventListener('pointermove', (e) => {
        // only mouse hover
        if (e.pointerType !== 'mouse') return;

        // ripple only on button (skip if not over a button or if excluded)
        const target = e.target.closest(buttons);
        if (!target || target.matches(noRippleButtons)) {
            if (activeTarget) clearTarget(activeTarget);
            activeTarget = null;
            return;
        }

        if (activeTarget && activeTarget !== target) clearTarget(activeTarget);
        activeTarget = target;

        // positioning ripple
        target.style.position = 'relative';
        const rect = target.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        target.style.setProperty('--mouse-x', `${(x / rect.width) * 100}%`);
        target.style.setProperty('--mouse-y', `${(y / rect.height) * 100}%`);
        target.style.setProperty('--mouse-opacity', '1');

        if (!target.querySelector('.ripple')) {
            const ripple = document.createElement('div');
            ripple.className = 'ripple ripple--card';
            target.appendChild(ripple);
        }

        const wave = target.querySelector('.ripple');
        wave.style.left = `${x}px`;
        wave.style.top = `${y}px`;
    });

    document.addEventListener('click', (e) => {
        const target = e.target.closest(buttons);
        // Skip if not a button or if excluded
        if (!target || target.matches(noRippleButtons)) return;

        // Create ripple at click position
        const rect = target.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        if (!target.querySelector('.ripple')) {
            const ripple = document.createElement('div');
            ripple.className = 'ripple';
            target.style.position = 'relative'; // ensure positioning context
            target.appendChild(ripple);
        }

        const wave = target.querySelector('.ripple');
        // Position ripple centered on mouse
        wave.style.left = `${x}px`;
        wave.style.top = `${y}px`;
        wave.style.right = 'auto';
        wave.style.bottom = 'auto';

        target.style.setProperty('--mouse-opacity', '1');
    });

    document.addEventListener('mouseout', (e) => {
        if (e.relatedTarget) return;
        clearTarget(activeTarget);
        activeTarget = null;
    });
});
