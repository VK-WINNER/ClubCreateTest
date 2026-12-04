// Site-wide text size controls in the navbar.
(function () {
    'use strict';

    var STORAGE_KEY = 'clubcreate-font-scale-v2';
    var DEFAULT_SCALE = 1;
    var MIN_SCALE = 0.6;
    var MAX_SCALE = 1.5;
    var STEP = 0.1;

    function clampScale(value) {
        if (!isFinite(value)) return DEFAULT_SCALE;
        return Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.round(value * 100) / 100));
    }

    function readStoredScale() {
        try {
            var stored = localStorage.getItem(STORAGE_KEY);
            return stored === null ? DEFAULT_SCALE : clampScale(parseFloat(stored));
        } catch (error) {
            return DEFAULT_SCALE;
        }
    }

    var scale = readStoredScale();
    var baseRootFontSize = 0;

    function getBaseRootFontSize() {
        if (!baseRootFontSize) {
            // Bootstrap sets the root size to 10px, so measure the real default
            // instead of assuming 16px. This keeps 100% at the site's true size.
            baseRootFontSize = parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 16;
        }
        return baseRootFontSize;
    }

    function applyScale() {
        var root = document.documentElement;

        // body text is sized from this variable in style.css.
        root.style.setProperty('--font-scale', String(scale));

        if (scale === DEFAULT_SCALE) {
            // Leave the page's original/default font size untouched at 100%.
            root.style.removeProperty('font-size');
        } else {
            root.style.fontSize = (getBaseRootFontSize() * scale) + 'px';
        }
    }

    function saveScale() {
        try {
            if (scale === DEFAULT_SCALE) {
                localStorage.removeItem(STORAGE_KEY);
            } else {
                localStorage.setItem(STORAGE_KEY, String(scale));
            }
        } catch (error) {
            // Storage can be unavailable in private browsing; the controls still work.
        }
    }

    function updateButtons() {
        var buttons = document.querySelectorAll('.font-size-btn');
        var percent = Math.round(scale * 100);

        Array.prototype.forEach.call(buttons, function (button) {
            if (button.hasAttribute('data-font-reset')) {
                button.title = 'Reset text size to default (100%)';
                return;
            }

            var step = parseFloat(button.getAttribute('data-font-step'));
            var isDecrease = step < 0;

            button.disabled = isDecrease ? scale <= MIN_SCALE : scale >= MAX_SCALE;
            button.title = (isDecrease ? 'Decrease' : 'Increase') + ' text size (currently ' + percent + '%)';
        });
    }

    function setScale(nextScale) {
        scale = clampScale(nextScale);
        applyScale();
        saveScale();
        updateButtons();
    }

    function buildControls() {
        var nav = document.querySelector('.topbar .navbar-nav.navbar-right');
        if (!nav || nav.querySelector('.navbar-font-controls')) return;

        var item = document.createElement('li');
        item.className = 'navbar-font-controls';
        item.setAttribute('role', 'group');
        item.setAttribute('aria-label', 'Text size');
        item.innerHTML =
            '<button type="button" class="font-size-btn" data-font-step="-1" aria-label="Decrease text size" title="Decrease text size">A&minus;</button>' +
            '<button type="button" class="font-size-btn" data-font-reset="1" aria-label="Reset text size to default" title="Reset text size to default">A</button>' +
            '<button type="button" class="font-size-btn" data-font-step="1" aria-label="Increase text size" title="Increase text size">A+</button>';

        item.addEventListener('click', function (event) {
            var resetButton = event.target.closest('[data-font-reset]');
            if (resetButton) {
                event.preventDefault();
                setScale(DEFAULT_SCALE);
                return;
            }

            var button = event.target.closest('.font-size-btn[data-font-step]');
            if (!button) return;

            event.preventDefault();
            setScale(scale + parseFloat(button.getAttribute('data-font-step')) * STEP);
        });

        nav.appendChild(item);
        updateButtons();
    }

    // Apply immediately so a saved size does not flash at the default size.
    applyScale();

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', buildControls);
    } else {
        buildControls();
    }

    window.addEventListener('storage', function (event) {
        if (event.key !== STORAGE_KEY) return;
        scale = readStoredScale();
        applyScale();
        updateButtons();
    });
})();
