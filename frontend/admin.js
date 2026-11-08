(function () {
    "use strict";

    const tableName = "club_applications";

    function id(name) {
        return document.getElementById(name);
    }

    function loadUserApplications(userId) {
        const list = id("userApplicationsList");
        if (!list) return;

        list.innerHTML = '<div class="loading-state">Loading your applications...</div>';

        supabaseClient
            .from(tableName)
            .select("*")
            .eq("applicant_id", userId)
            .order("created_at", { ascending: false })
            .then(function (result) {
                if (result.error) throw result.error;

                const apps = result.data || [];
                if (apps.length === 0) {
                    list.innerHTML = '<div class="empty-state">You haven\'t submitted any club applications yet.</div>';
                    return;
                }

                list.innerHTML = apps.map(function (app) {
                    let statusClass = "status-pending";
                    if (app.status === "approved") statusClass = "status-approved";
                    if (app.status === "rejected") statusClass = "status-rejected";

                    return `
                    <div class="user-application-card">
                        <div class="card-header">
                            <h3>${escape(app.proposed_name)}</h3>
                            <span class="status-badge ${statusClass}">${escape(app.status.toUpperCase())}</span>
                        </div>
                        <div class="card-body">
                            <p><b>Purpose:</b> ${escape(app.club_purpose)}</p>
                            <p><b>Description:</b> ${escape(app.proposed_description)}</p>
                        </div>
                    </div>`;
                }).join("");
            })
            .catch(function (error) {
                console.error("Could not load user applications:", error);
                list.innerHTML = '<div class="error-state">Error loading applications.</div>';
            });
    }

    function escape(text) {
        return String(text || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "'");
    }

    function logout() {
        supabaseClient.auth.signOut().then(function () {
            window.location.href = "login.html";
        });
    }

    function protectPage() {
        supabaseClient.auth
            .getSession()
            .then(function (result) {
                if (result.error) throw result.error;
                if (!result.data.session) {
                    window.location.href = "login.html";
                    return;
                }

                const user = result.data.session.user;
                const welcome = id("welcomeMessage");
                if (welcome && user.user_metadata && user.user_metadata.username) {
                    welcome.textContent = "Welcome back, " + user.user_metadata.username + "!";
                }

                loadUserApplications(user.id);
            })
            .catch(function (error) {
                console.error(error);
                window.location.href = "login.html";
            });
    }

    document.addEventListener("DOMContentLoaded", function () {
        protectPage();
        const logoutBtn = id("logoutButton");
        if (logoutBtn) logoutBtn.onclick = logout;
    });
})();
