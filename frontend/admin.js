(function () {
    "use strict";

    // Array to keep track of applications the admin has visually cleared (local view only).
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
            .replace(/'/g, "&#39;");
    }

    function updateApplicationStatus(appId, newStatus) {
        if (!confirm(`Are you sure you want to ${newStatus === "approved" ? "approve" : "reject"} this application?`)) return;

        const call = newStatus === "approved" ? window.clubsApi.approveClub : window.clubsApi.denyClub;
        call(Number(appId))
            .then(function () {
                loadAdminApplications();
                id("databaseStatus").textContent = newStatus === "approved" ? "Application approved!" : "Application rejected!";
            })
            .catch(function (error) {
                console.error("Could not update application status:", error);
                id("databaseStatus").textContent = "Error updating application: " + error.message;
            });
    }

    function refreshAdminStats(allApps) {
        const visibleApps = allApps.filter(app => !hiddenAppIds.includes(app.club_id));
        const total = visibleApps.length;
        id("totalApplications").textContent = total;
        id("pendingApplications").textContent = total;
        id("approvedApplications").textContent = 0;
        id("visibleCount").textContent = `Showing ${total} Applications`;
    }

    function renderApplications(apps) {
        const list = id("adminApplicationsList");
        if (!list) return;
        let visibleApps = apps.filter(app => !hiddenAppIds.includes(app.club_id));
        const searchBox = id("applicationSearch");
        if (searchBox && searchBox.value.trim() !== "") {
            const query = searchBox.value.toLowerCase().trim();
            visibleApps = visibleApps.filter(app => app.name && app.name.toLowerCase().includes(query));
        }

        if (visibleApps.length === 0) {
            list.innerHTML = '<div class="card empty">No applications visible.</div>';
            return;
        }

        list.innerHTML = visibleApps.map(function (app) {
            return `
            <div class="card">
                <div class="card-head">
                    <h3>${escape(app.name)}</h3>
                    <span class="tag tag--pending">PENDING</span>
                </div>
                <div>
                    <p><b>Owners:</b> ${escape(app.owner_ids.join(", "))}</p>
                    <p><b>Members:</b> ${escape(app.member_count)}</p>
                </div>
                <div class="card-actions">
                    <button class="btn btn-small btn-approve" data-app-id="${escape(app.club_id)}">Accept</button>
                    <button class="btn btn-small btn-reject" data-app-id="${escape(app.club_id)}">Deny</button>
                </div>
            </div>`;
        }).join("");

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

        window.clubsApi.listPendingClubs()
            .then(function (apps) {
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
        window.clubsApi.logout();
        window.location.href = "login.html";
    }

    function protectPage() {
        if (!window.clubsApi.currentUser()) {
            window.location.href = "login.html";
            return;
        }
        if (!window.clubsApi.isAdmin()) {
            alert("Access denied. Admin privileges required.");
            window.location.href = "index.html";
            return;
        }
        loadAdminApplications();
    }

    document.addEventListener("DOMContentLoaded", function () {
        protectPage();

        const logoutBtn = id("logoutButton");
        if (logoutBtn) logoutBtn.onclick = logout;

        const refreshBtn = id("refreshApplicationsButton");
        if (refreshBtn) refreshBtn.onclick = loadAdminApplications;

        const clearBtn = id("clearApplicationsButton");
        if (clearBtn) {
            clearBtn.onclick = function () {
                if (confirm("Are you sure you want to delete all pending applications?")) {
                    window.clubsApi.clearPendingClubs()
                        .then(function () {
                            loadAdminApplications();
                            id("databaseStatus").textContent = "Pending applications cleared.";
                        })
                        .catch(function (error) {
                            console.error(error);
                            id("databaseStatus").textContent = "Error clearing applications: " + error.message;
                        });
                }
            };
        }

        const searchBox = id("applicationSearch");
        if (searchBox) {
            searchBox.addEventListener("input", function () {
                if (window.adminRawAppsData) {
                    renderApplications(window.adminRawAppsData);
                }
            });
        }
    });
})();
