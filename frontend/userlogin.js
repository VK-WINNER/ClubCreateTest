(function () {
    "use strict";

    const passwordInput = document.getElementById("password");

    function showMessage(text, isError) {
        const msgEl = document.getElementById("message");
        msgEl.textContent = text;
        if (isError) {
            msgEl.style.color = "#ff4d4d";
        } else {
            msgEl.style.color = "";
        }
    }

    function saveProfile(user) {
        const userName = user.user_metadata ? user.user_metadata.username : "";
        if (!userName) return Promise.resolve();
        return supabaseClient
            .from("profiles")
            .insert({ id: user.id, username: userName })
            .then(function (result) {
                if (result.error && result.error.code !== "23505") {
                    console.warn("Profile not saved:", result.error.message);
                }
            });
    }

    function goToDashboard(text) {
        showMessage(text, false);
        setTimeout(function () {
            window.location.href = "dashboard.html";
        }, 1000);
    }

    const togglePassword = document.getElementById("togglePassword");

    document.getElementById("loginButton").addEventListener("click", function () {
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        if (!email || !password) return showMessage("Enter email and password", true);
        showMessage("Signing in...", false);
        supabaseClient.auth
            .signInWithPassword({ email: email, password: password })
            .then(function (result) {
                if (result.error) throw result.error;
                return saveProfile(result.data.user).then(function () {
                    goToDashboard("Login successful");
                });
            })
            .catch(function (error) {
                showMessage(error.message, true);
            });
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

    document.getElementById("signupButton").addEventListener("click", function () {
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const userName = document.getElementById("username").value.trim();

        if (!email || !password || !userName) {
            return showMessage("Enter username, email, and password", true);
        }

        showMessage("Checking username...", false);

        supabaseClient
            .from("profiles")
            .select("username")
            .eq("username", userName)
            .maybeSingle()
            .then(function (checkResult) {
                if (checkResult.error) throw checkResult.error;

                if (checkResult.data) {
                    showMessage("Sorry! That username is taken! Try a new one...(hint:Think of Something unique for a change :D)", true);
                    return;
                }

                showMessage("Creating account...", false);
                supabaseClient.auth
                    .signUp({
                        email: email,
                        password: password,
                        options: { data: { username: userName } }
                    })
                    .then(function (signUpResult) {
                        if (signUpResult.error) throw signUpResult.error;
                        return saveProfile(signUpResult.data.user);
                    })
                    .then(function () {
                        goToDashboard("Account created!");
                    })
                    .catch(function (error) {
                        showMessage(error.message, true);
                    });
            })
            .catch(function (error) {
                showMessage(error.message, true);
            });
    });
})();
