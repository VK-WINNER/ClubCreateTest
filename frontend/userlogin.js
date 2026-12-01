(function () {
    "use strict";

    function showMessage(text, isError) {
        const msgEl = document.getElementById("message");
        msgEl.textContent = text;
        if (isError) {
            msgEl.style.color = "#ff4d4d";
        } else {
            msgEl.style.color = "";
        }
    }

    function goToDashboard(text) {
        showMessage(text, false);
        setTimeout(function () {
            window.location.href = "dashboard.html";
        }, 1000);
    }

    document.getElementById("loginButton").addEventListener("click", function () {
        const identifier = document.getElementById("email").value.trim() || document.getElementById("username").value.trim();
        const password = document.getElementById("password").value;
        if (!identifier || !password) return showMessage("Enter email or username, and password", true);
        showMessage("Signing in...", false);
        window.clubsApi.login(identifier, password)
            .then(function () {
                goToDashboard("Login successful");
            })
            .catch(function (error) {
                showMessage(error.message, true);
            });
    });

    document.getElementById("signupButton").addEventListener("click", function () {
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const userName = document.getElementById("username").value.trim();

        if (!email || !password || !userName) {
            return showMessage("Enter username, email, and password", true);
        }
        if (email.indexOf("@") === -1) {
            return showMessage("Enter a valid email address", true);
        }

        showMessage("Creating account...", false);
        window.clubsApi.signup({ username: userName, email: email, password: password, displayName: userName })
            .then(function () {
                goToDashboard("Account created!");
            })
            .catch(function (error) {
                if (error.status === 409) {
                    showMessage("Sorry! That username or email is taken! Try a new one...(hint:Think of Something unique for a change :D)", true);
                } else {
                    showMessage(error.message, true);
                }
            });
    });
})();
