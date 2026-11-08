(function () {
    "use strict";

    const tableName = "club_applications";

    function readField(id) {
        const element = document.getElementById(id);
        return element ? element.value.trim() : "";
    }

    function setMessage(text, type) {
        const target = document.getElementById("formMessage");
        if (!target) return;
        target.textContent = text;
        target.className = type ? "message-line " + type : "message-line";
    }

    function getSessionUser() {
        return supabaseClient.auth.getSession().then(function (result) {
            if (result.error) throw result.error;
            return result.data.session ? result.data.session.user : null;
        });
    }

    function buildApplication(user) {
        return {
            applicant_id: user.id,
            proposed_name: readField("proposed_name"),
            club_purpose: readField("leader"),
            proposed_description: readField("proposed_description"),
            status: "pending"
        };
    }

    function validateApplication(application) {
        if (!application.proposed_name) {
            setMessage("Enter a name for your club.", "message-error");
            return false;
        }
        if (application.club_purpose === "none" || !application.club_purpose) {
            setMessage("Please select a club leader choice.", "message-error");
            return false;
        }
        if (!application.proposed_description) {
            setMessage("Describe your club idea.", "message-error");
            return false;
        }
        return true;
    }

    function submitApplication(form) {
        setMessage("Submitting application...");
        getSessionUser()
            .then(function (user) {
                if (!user) {
                    setMessage("Please log in before submitting an application!", "message-error");
                    return;
                }
                const application = buildApplication(user);
                if (!validateApplication(application)) return;

                return supabaseClient.from(tableName).insert(application).then(function (result) {
                    if (result.error) throw result.error;
                    form.reset();
                    setMessage("Application submitted! You will receive results within 3-5 business days.", "message-success");
                });
            })
            .catch(function (error) {
                console.error("Could not submit application:", error);
                setMessage(error.message || "Could not submit application! Please try again...", "message-error");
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
