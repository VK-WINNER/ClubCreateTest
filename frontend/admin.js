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
                        <div class="card-actions">
                            <button class="btn btn-small btn-accept" data-app-id="${app.id}" ${app.status !== "pending" ? "disabled" : ""}>Accept</button>
                            <button class="btn btn-small btn-deny" data-app-id="${app.id}" ${app.status !== "pending" ? "disabled" : ""}>Deny</button>
                        </div>
                    </div>`;
                }).join("");

                //  accept/deny 
                id("adminApplicationsList").querySelectorAll(".btn-accept, .btn-deny").forEach(function (btn) {
                    btn.onclick = function () {
                        const appId = this.getAttribute("data-app-id");
                        const action = this.classList.contains("btn-accept") ? "approved" : "rejected";
                        updateApplicationStatus(appId, action);
                    };
                });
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
            .replace(/'/g, "&#39;");
    }

    function updateApplicationStatus(appId, newStatus) {
        if (!confirm(`Are you sure you want to ${newStatus === "approved" ? "approve" : "reject"} this application?`)) return;

        supabaseClient
            .from(tableName)
            .update({ status: newStatus })
            .eq("id", appId)
            .then(function (result) {
                if (result.error) throw result.error;
                // reload the admin 
                loadAdminApplications();
                //  confirm message
                const msg = newStatus === "approved" ? "Application approved!" : "Application rejected!";
                setMessage(msg, "message-success");
            })
            .catch(function (error) {
                console.error("Could not update application status:", error);
                setMessage("Error updating application status: " + error.message, "message-error");
            });
    }

    function setMessage(text, type) {
        const meta = id("adminMetaMessage");
        if (meta) {
            meta.textContent = text;
            meta.className = type ? "admin-meta-item " + type : "admin-meta-item";
        } else {
            // Create a temporary message element
            const msgDiv = document.createElement("div");
            msgDiv.className = type ? "admin-meta-item " + type : "admin-meta-item";
            msgDiv.textContent = text;
            const adminMeta = id("adminMeta");
            if (adminMeta) {
                adminMeta.insertBefore(msgDiv, adminMeta.firstChild);
            }
        }
    }

    function refreshAdminStats() {
        supabaseClient
            .from(tableName)
            .select("*")
            .then(function (result) {
                if (result.error) throw result.error;
                const apps = result.data || [];
                const total = apps.length;
                const pending = apps.filter(function (a) { return a.status === "pending"; }).length;
                const approved = apps.filter(function (a) { return a.status === "approved"; }).length;
                const rejected = apps.filter(function (a) { return a.status === "rejected"; }).length;

                id("totalApplications").textContent = total;
                id("pendingApplications").textContent = pending;
                id("approvedApplications").textContent = approved;
                id("visibleCount").textContent = `Showing ${total} Applications`;
            })
            .catch(function (error) {
                console.error("Could not refresh stats:", error);
            });
    }

    function loadAdminApplications() {
        const list = id("adminApplicationsList");
        if (!list) return;
        list.innerHTML = "<div class='loading-state'>Loading Applications...</div>";
        supabaseClient
            .from(tableName)
            .select("*")
            .order("created_at", { ascending: false })
            .then(function (result) {
                if (result.error) throw result.error;
                const apps = result.data || [];
                if (apps.length === 0) {
                    list.innerHTML = '<div class="empty-state">No applications yet.</div>';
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
                        <div class="card-actions">
                            <button class="btn btn-small btn-accept" data-app-id="${app.id}" ${app.status !== "pending" ? "disabled" : ""}>Accept</button>
                            <button class="btn btn-small btn-deny" data-app-id="${app.id}" ${app.status !== "pending" ? "disabled" : ""}>Deny</button>
                        </div>
                    </div>`;
                }).join("");

                // the accept/deny 
                id("adminApplicationsList").querySelectorAll(".btn-accept, .btn-deny").forEach(function (btn) {
                    btn.onclick = function () {
                        const appId = this.getAttribute("data-app-id");
                        const action = this.classList.contains("btn-accept") ? "approved" : "rejected";
                        updateApplicationStatus(appId, action);
                    };
                });

                // refresh stats after loading
                refreshAdminStats();
            })
            .catch(function (error) {
                console.error("Could not load admin applications:", error);
                list.innerHTML = "<div class='empty-state'>Could not load applications.</div>";
            });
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

        // loadin admin applications 
        loadAdminApplications();
    });
})();
