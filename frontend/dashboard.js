(function () {
    "use strict";

            
    function id(name) { return document.getElementById(name); }

    function escapeHtml(value) {
        return String(value || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function formatDate(value) {
        const date = new Date(typeof value === "number" ? value * 1000 : value);
        if (isNaN(date.getTime())) return "Unknown date";
        return date.toLocaleString([], { year: "numeric", month: "short", day: "numeric" });
    }

    function formatStatus(value) {
        const status = String(value || "pending");
        return status.charAt(0).toUpperCase() + status.slice(1);
    }

    function statusClass(value) {
        const status = String(value || "pending").toLowerCase().replace(/[^a-z0-9-]/g, "");
        return "tag tag--" + status;
    }

    async function init() {
        try {
            if (!window.clubsApi.currentUser()) {
                window.location.href = "userlogin.html";
                return;
            }

            await loadClubs();

            const clearBtn = id("clearApplicationsButton");
            if (clearBtn) {
                clearBtn.addEventListener("click", clearApplications);
            }
        } catch (err) {
            console.error("Initialization Error:", err);
            const appList = id("applicationsList");
            const clubList = id("joinedClubsList");
            if (appList) appList.innerHTML = `<div class='card empty' style='color: #ff4d4d;'>Error: ${escapeHtml(err.message)}</div>`;
            if (clubList) clubList.innerHTML = `<div class='card empty' style='color: #ff4d4d;'>Error: ${escapeHtml(err.message)}</div>`;
        }
    }

    async function loadClubs() {
        const list = id("applicationsList");
        const count = id("applicationCount");
        const clubList = id("joinedClubsList");

        let clubs = [];
        try {
            clubs = await window.clubsApi.myClubs();
        } catch (err) {
            console.error("Could not load clubs:", err);
            if (list) list.innerHTML = "<div class='card empty'>Could not load applications.</div>";
            if (clubList) clubList.innerHTML = "<div class='card empty'>Could not load joined clubs.</div>";
            return;
        }

        const applications = clubs
            .filter(function (club) { return club.role === "owner"; })
            .sort(function (a, b) { return b.created - a.created; });
        const joined = clubs.filter(function (club) { return club.status === "approved"; });

        if (count) count.textContent = String(applications.length);
        renderSummary(applications);
        renderApplications(applications);
        renderJoinedClubs(joined);
    }

    async function clearApplications() {
        if (!confirm("Delete all your applications?")) return;
        try {
            const list = id("applicationsList");
            if (list) list.innerHTML = "<div class='card empty'><i class='fa fa-spinner fa-spin'></i> Deleting...</div>";

            await window.clubsApi.clearMyApplications();
            await loadClubs();
        } catch (err) {
            console.error("Could not delete applications:", err);
            alert("Failed to delete: " + err.message);
            await loadClubs();
        }
    }

    function renderSummary(applications) {
        const summary = id("applicationSummary");
        if (!summary) return;
        if (applications.length === 0) {
            summary.innerHTML = "<h3>Latest Application</h3><p class='hint'>No applications yet. Start one from the application page.</p>";
            return;
        }
        const latest = applications[0];
        summary.innerHTML = [
            "<h3>Latest Application</h3>",
            "<p class='hint'>" + escapeHtml(latest.name) + "</p>",
            "<div class='info'>",
            "<div class='info-row'><span class='info-key'>Status</span><span class='info-val'>" + escapeHtml(formatStatus(latest.status)) + "</span></div>",
            "<div class='info-row'><span class='info-key'>About</span><span class='info-val'>" + escapeHtml(latest.about) + "</span></div>",
            "<div class='info-row'><span class='info-key'>Submitted</span><span class='info-val'>" + escapeHtml(formatDate(latest.created)) + "</span></div>",
            "</div>"
        ].join("");
    }

    function renderApplications(applications) {
        const list = id("applicationsList");
        if (!list) return;
        if (applications.length === 0) {
            list.innerHTML = "<div class='card empty'>No applications yet. Start one from the application page.</div>";
            return;
        }
        list.innerHTML = applications.map(function (application) {
            return [
                "<article class='card'>",
                "<div class='card-head'>",
                "<div>",
                "<h3 class='card-title'>" + escapeHtml(application.name) + "</h3>",
                "<div class='card-time'>" + escapeHtml(formatDate(application.created)) + "</div>",
                "</div>",
                "<span class='" + statusClass(application.status) + "'>" + escapeHtml(formatStatus(application.status)) + "</span>",
                "</div>",
                "<div class='info'>",
                "<div class='info-row'><span class='info-key'>About</span><span class='info-val'>" + escapeHtml(application.about) + "</span></div>",
                "</div>",
                "</article>"
            ].join("");
        }).join("");
    }

    function renderJoinedClubs(memberships) {
        const list = id("joinedClubsList");
        if (!list) return;

        // Apply grid styling directly via JS to enforce side-by-side layout that wraps vertically
        list.style.display = "grid";
        list.style.gridTemplateColumns = "repeat(auto-fill, minmax(300px, 1fr))";
        list.style.gap = "15px";

        if (memberships.length === 0) {
            list.innerHTML = "<div class='card empty' style='grid-column: 1 / -1;'>You haven't joined any clubs yet.</div>";
            return;
        }

        list.innerHTML = memberships.map(function (membership) {
            const club = membership;
            const isLeader = membership.role === 'owner' || membership.role === 'admin';
            const roleDisplay = isLeader ? 'Club Leader' : 'Member';
            const roleClass = isLeader ? 'tag--approved' : 'tag--pending';
            const dashboardUrl = "clubdashboard.html?id=" + encodeURIComponent(club.club_id);

            return [
                "<a href='" + dashboardUrl + "' style='text-decoration: none; color: inherit; display: block; height: 100%;'>",
                "<article class='card' style='padding: 15px; cursor: pointer; transition: transform 0.2s ease, box-shadow 0.2s ease; height: 100%; display: flex; flex-direction: column; justify-content: center;'>",
                "<div style='display: flex; justify-content: space-between; align-items: center; gap: 10px;'>",
                "<h3 class='card-title' style='margin: 0; font-size: 1.25rem; word-break: break-word;'>" + escapeHtml(club.name) + "</h3>",
                "<span class='tag " + roleClass + "' style='white-space: nowrap;'>" + escapeHtml(roleDisplay) + "</span>",
                "</div>",
                "</article>",
                "</a>"
            ].join("");
        }).join("");
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }

})();