(function () {
    "use strict";

    function readField(id) {
        const element = document.getElementById(id);
        return element ? element.value.trim() : "";
    }

    function setMessage(text, type) {
        const target = document.getElementById("formMessage");
        if (!target) return;
        target.textContent = text;
        target.className = type ? "msg msg--" + type : "msg";
    }

    function validateApplication(name, about) {
        if (!name) {
            setMessage("Enter a name for your club.", "error");
            return false;
        }
        if (name.length < 3) {
            setMessage("Club name must be at least 3 characters.", "error");
            return false;
        }
        if (!about) {
            setMessage("Tell us about your club.", "error");
            return false;
        }
        return true;
    }

    function submitApplication(form) {
        if (!window.clubsApi.currentUser()) {
            setMessage("Please log in before submitting an application!", "error");
            return;
        }
        const name = readField("proposed_name");
        const about = readField("proposed_description");
        if (!validateApplication(name, about)) return;

        setMessage("Submitting application...");
        window.clubsApi.createClub(name, about)
            .then(function () {
                form.reset();
                setMessage("Application submitted! You will receive results within 3-5 business days.", "success");
            })
            .catch(function (error) {
                console.error("Could not submit application:", error);
                setMessage(error.message || "Could not submit application! Please try again...", "error");
            });
    }

    document.addEventListener("DOMContentLoaded", function () {
        const form = document.getElementById("applicationForm");
        if (!form) return;
        form.addEventListener("submit", function (event) {
            event.preventDefault();
            submitApplication(form);
        });
    });
})();
