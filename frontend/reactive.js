document.addEventListener('DOMContentLoaded', () => {
    const buttons = 'button, a[href]';
    const noRippleButtons = '#clearApplicationsButton';
    let activeTarget = null;

    const clearTarget = (target) => {
        if (!target) return;
        target.style.setProperty('--mouse-opacity', '0');
        const wave = target.querySelector('.ripple');
        if (wave) wave.remove();
    };

    document.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;

        const target = e.target.closest(buttons);
        if (!target || target.matches(noRippleButtons)) {
            if (activeTarget) clearTarget(activeTarget);
            activeTarget = null;
            return;
        }

        if (activeTarget && activeTarget !== target) clearTarget(activeTarget);
        activeTarget = target;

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
.0
    document.addEventListener('click', (e) => {
        const target = e.target.closest(buttons);
        if (!target || target.matches(noRippleButtons)) return;

        const rect = target.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        if (!target.querySelector('.ripple')) {
            const ripple = document.createElement('div');
            ripple.className = 'ripple';
            target.style.position = 'relative';
            target.appendChild(ripple);
        }

        const wave = target.querySelector('.ripple');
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
