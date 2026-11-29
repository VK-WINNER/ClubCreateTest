(function () {
    "use strict";

    const tableName = "club_applications";

    // Array to keep track of applications the admin has vissualy cleared not acctually for the real club or the members.
    let hiddenAppIds = JSON.parse(localStorage.getItem('adminHiddenApps')) || [];

    function id(name) {
        return document.getElementById(name);
    }

    function escape(text) {
        return String(text || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "'");
    }

    function hideApplicationsLocally(appsToHide) {
        const newIds = appsToHide.map(app => app.id);
        hiddenAppIds = [...new Set([...hiddenAppIds, ...newIds])];

        // Save to browser storage so they stay hidden for the ddmin
        localStorage.setItem('adminHiddenApps', JSON.stringify(hiddenAppIds));

        // Reload the ui
        loadAdminApplications();
        id("databaseStatus").textContent = "Cleared visually from dashboard.";
    }

    function updateApplicationStatus(appId, newStatus) {
        if (!confirm(`Are you sure you want to ${newStatus === "approved" ? "approve" : "reject"} this application?`)) return;

        supabaseClient
            .from(tableName)
            .update({ status: newStatus })
            .eq("id", appId)
            .then(function (result) {
                if (result.error) throw result.error;
                loadAdminApplications();
                id("databaseStatus").textContent = newStatus === "approved" ? "Application approved!" : "Application rejected!";
            })
            .catch(function (error) {
                console.error("Could not update application status:", error);
                id("databaseStatus").textContent = "Error updating application.";
            });
    }

    function refreshAdminStats(allApps) {
        // Filter out visually hidden apps for the stats counter
        const visibleApps = allApps.filter(app => !hiddenAppIds.includes(app.id));

        const total = visibleApps.length;
        const pending = visibleApps.filter(function (a) { return a.status === "pending"; }).length;
        const approved = visibleApps.filter(function (a) { return a.status === "approved"; }).length;

        id("totalApplications").textContent = total;
        id("pendingApplications").textContent = pending;
        id("approvedApplications").textContent = approved;
        id("visibleCount").textContent = `Showing ${total} Applications`;
    }

    function renderApplications(apps) {
        const list = id("adminApplicationsList");
        if (!list) return;
        let visibleApps = apps.filter(app => !hiddenAppIds.includes(app.id));
        const searchBox = id("applicationSearch");
        if (searchBox && searchBox.value.trim() !== "") {
            const query = searchBox.value.toLowerCase().trim();
            visibleApps = visibleApps.filter(app =>
                (app.proposed_name && app.proposed_name.toLowerCase().includes(query)) ||
                (app.club_purpose && app.club_purpose.toLowerCase().includes(query))
            );
        }

        if (visibleApps.length === 0) {
            list.innerHTML = '<div class="card empty">No applications visible.</div>';
            return;
        }

        list.innerHTML = visibleApps.map(function (app) {
            let statusClass = "tag--pending";
            if (app.status === "approved") statusClass = "tag--approved";
            if (app.status === "rejected") statusClass = "tag--rejected";

            return `
            <div class="card">
                <div class="card-head">
                    <h3>${escape(app.proposed_name)}</h3>
                    <span class="tag ${statusClass}">${escape(app.status.toUpperCase())}</span>
                </div>
                <div>
                    <p><b>Purpose:</b> ${escape(app.club_purpose)}</p>
                    <p><b>Description:</b> ${escape(app.proposed_description)}</p>
                </div>
                <div class="card-actions">
                    <button class="btn btn-small btn-approve" data-app-id="${app.id}" ${app.status !== "pending" ? "disabled" : ""}>Accept</button>
                    <button class="btn btn-small btn-reject" data-app-id="${app.id}" ${app.status !== "pending" ? "disabled" : ""}>Deny</button>
                </div>
            </div>`;
        }).join("");

        // Bind buttons
        list.querySelectorAll(".btn-approve, .btn-reject").forEach(function (btn) {
            btn.onclick = function () {
                const appId = this.getAttribute("data-app-id");
                const action = this.classList.contains("btn-approve") ? "approved" : "rejected";
                updateApplicationStatus(appId, action);
            };
        });
    }

    function loadAdminApplications() {
        const list = id("adminApplicationsList");
        if (!list) return;

        list.innerHTML = "<div class='card empty'><i class='fa fa-spinner fa-spin'></i> Loading Applications...</div>";
        id("databaseStatus").textContent = "Fetching from database...";

        supabaseClient
            .from(tableName)
            .select("*")
            .order("created_at", { ascending: false })
            .then(function (result) {
                if (result.error) throw result.error;
                const apps = result.data || [];
                window.adminRawAppsData = apps;

                renderApplications(apps);
                refreshAdminStats(apps);
                id("databaseStatus").textContent = "Up to date.";
            })
            .catch(function (error) {
                console.error("Could not load admin applications:", error);
                list.innerHTML = "<div class='card empty' style='color:#ff4d4d;'>Could not load applications.</div>";
                id("databaseStatus").textContent = "Database Error.";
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

                // Verify admin role via profile
                supabaseClient.from("profiles").select("role").eq("id", user.id).single()
                    .then(profileRes => {
                        if (profileRes.error || !['admin', 'founder', 'developer'].includes(profileRes.data.role.toLowerCase())) {
                            alert("Access denied. Admin privileges required.");
                            window.location.href = "index.html";
                        } else {
                            loadAdminApplications();
                        }
                    });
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

        const refreshBtn = id("refreshApplicationsButton");
        if (refreshBtn) refreshBtn.onclick = loadAdminApplications;

        const clearBtn = id("clearApplicationsButton");
        if (clearBtn) {
            clearBtn.onclick = function() {
                if (confirm("Are you sure you want to delete these clubs from your view?(Clear your local storage to get back)")) {
                    hideApplicationsLocally(window.adminRawAppsData || []);
                }
            };
        }

        const searchBox = id("applicationSearch");
        if (searchBox) {
            searchBox.addEventListener("input", function() {
                if (window.adminRawAppsData) {
                    renderApplications(window.adminRawAppsData);
                }
            });
        }
    });
})();