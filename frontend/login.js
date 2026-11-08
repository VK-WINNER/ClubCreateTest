(function () {
    "use strict";

    document.addEventListener("DOMContentLoaded", function () {
        const emailInput = document.getElementById("email");
        const passwordInput = document.getElementById("password");
        const button = document.getElementById("loginButton");
        const message = document.getElementById("message");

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
    });
})();
