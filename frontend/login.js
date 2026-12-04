(function () {
    "use strict";

    document.addEventListener("DOMContentLoaded", function () {
        const emailInput = document.getElementById("email");
        const passwordInput = document.getElementById("password");
        const button = document.getElementById("loginButton");
        const message = document.getElementById("message");
        const togglePassword = document.getElementById("togglePassword");

        function checkAdminAccess(userId) {
            supabaseClient
                .from("profiles")
                .select("role")
                .eq("id", userId)
                .maybeSingle()
                .then(function (result) {
                    if (result.error) throw result.error;

                    if (result.data && result.data.role === "admin") {
                        window.location.href = "admin.html";
                    } else {
                        message.textContent = "Access denied: Sign in with Admin.";
                        message.style.color = "#ff4d4d";
                        supabaseClient.auth.signOut();
                    }
                })
                .catch(function (error) {
                    console.error(error);
                    message.textContent = "Auth error";
                });
        }

        supabaseClient.auth.getSession().then(function (result) {
            if (result.data.session) {
                checkAdminAccess(result.data.session.user.id);
            }
        });

        button.onclick = function () {
            const email = emailInput.value.trim();
            const password = passwordInput.value;
            if (!email || !password) {
                message.textContent = "Enter Email and Password";
                return;
            }
            message.textContent = "Signing in...";
            supabaseClient.auth
                .signInWithPassword({ email: email, password: password })
                .then(function (result) {
                    if (result.error) throw result.error;
                    checkAdminAccess(result.data.user.id);
                })
                .catch(function (error) {
                    console.error(error);
                    message.textContent = error.message;
                    message.style.color = "#ff4d4d";
                });
        };

        passwordInput.addEventListener("keydown", function (event) {
            if (event.key === "Enter") button.click();
        });

        if (togglePassword) {
            const toggleIcon = togglePassword.querySelector("i");
            togglePassword.addEventListener("click", function () {
                const isHidden = passwordInput.getAttribute("type") === "password";
                const type = isHidden ? "text" : "password";
                passwordInput.setAttribute("type", type);
                if (toggleIcon) {
                    toggleIcon.classList.toggle("fa-eye", !isHidden);
                    toggleIcon.classList.toggle("fa-eye-slash", isHidden);
                }
                togglePassword.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
                togglePassword.setAttribute("title", isHidden ? "Hide password" : "Show password");
            });
        }
    });
})();
