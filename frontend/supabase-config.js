const { createClient } = window.supabase;
const SUPABASE_URL = "https://pldgzajfnrdbphhresty.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_nTShRZ7xR5NJalUeD4VCaQ_e-0LxqW3";
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
window.supabase = supabaseClient;
window.supabaseClient = supabaseClient;


// Mobile navbar: open/close the menu
(function () {
    function initNavbarToggles() {
        var toggles = document.querySelectorAll('.navbar-toggle[data-target]');

        Array.prototype.forEach.call(toggles, function (toggle) {
            toggle.setAttribute('aria-expanded', 'false');

            toggle.addEventListener('click', function (event) {
                var selector = toggle.getAttribute('data-target');
                var menu = selector ? document.querySelector(selector) : null;
                if (!menu) return;

                event.preventDefault();
                event.stopPropagation();

                var isOpen = !menu.classList.contains('in');
                menu.classList.toggle('in', isOpen);
                menu.classList.remove('collapsing');
                menu.style.height = '';
                menu.style.overflow = '';
                toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
            });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initNavbarToggles);
    } else {
        initNavbarToggles();
    }
})();


