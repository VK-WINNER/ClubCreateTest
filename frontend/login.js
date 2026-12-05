(function () {
    "use strict";

    document.addEventListener("DOMContentLoaded", function () {
        const emailInput = document.getElementById("email");
        const passwordInput = document.getElementById("password");
        const button = document.getElementById("loginButton");
        const message = document.getElementById("message");

        function denyAccess() {
            message.textContent = "Access denied: Sign in with Admin.";
            message.style.color = "#ff4d4d";
            window.clubsApi.logout();
        }

        if (window.clubsApi.isAdmin()) {
            window.location.href = "admin.html";
        }https://kanjclubs.advaitnair.dev/application.html

        button.onclick = function () {
            const identifier = emailInput.value.trim();
            const password = passwordInput.value;
            if (!identifier || !password) {
                message.textContent = "Enter Email and Password";
                return;
            }
            message.textContent = "Signing in...";
            window.clubsApi
                .login(identifier, password)
                .then(function () {
                    if (window.clubsApi.isAdmin()) {
                        window.location.href = "admin.html";
                    } else {
                        denyAccess();
                    }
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
