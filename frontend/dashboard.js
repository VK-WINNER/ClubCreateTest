(function () {
    "use strict";

    const tableName = "club_applications";
    let supabase = null;
    let currentUser = null;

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
        const date = new Date(value);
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
            // Ensure safe connection to Supabase
            supabase = window.supabaseClient || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);
            if (!supabase) throw new Error("Database connection failed. Please check supabase-config.js");

            const { data: { user }, error: authErr } = await supabase.auth.getUser();
            if (authErr || !user) {
                window.location.href = "userlogin.html";
                return;
            }
            currentUser = user;

            // Load everything
            await Promise.all([
                loadApplications(),
                loadJoinedClubs()
            ]);

            const clearBtn = id("clearApplicationsButton");
            if (clearBtn) {
                clearBtn.addEventListener("click", clearApplications);
            }
        } catch (err) {
            console.error("Initialization Error:", err);
            const appList = id("applicationsList");
            const clubList = id("joinedClubsList");
            if (appList) appList.innerHTML = `<div class='card empty' style='color: #ff4d4d;'>Error: ${err.message}</div>`;
            if (clubList) clubList.innerHTML = `<div class='card empty' style='color: #ff4d4d;'>Error: ${err.message}</div>`;
        }
    }

    async function loadApplications() {
        const list = id("applicationsList");
        const count = id("applicationCount");
        if (!list) return;

        try {
            const { data, error } = await supabase
                .from(tableName)
                .select("*")
                .eq("applicant_id", currentUser.id)
                .order("created_at", { ascending: false });

            if (error) throw error;
            const applications = data || [];

            if (count) count.textContent = String(applications.length);
            renderSummary(applications);
            renderApplications(applications);
        } catch (err) {
            console.error("Could not load applications:", err);
            list.innerHTML = "<div class='card empty'>Could not load applications.</div>";
        }
    }

    async function loadJoinedClubs() {
        const list = id("joinedClubsList");
        if (!list) return;

        try {
            const { data, error } = await supabase
                .from("club_members")
                .select("role, joined_at, club_applications ( id, proposed_name, club_purpose )")
                .eq("user_id", currentUser.id)
                .order("joined_at", { ascending: false });

            if (error) throw error;
            renderJoinedClubs(data || []);
        } catch (err) {
            console.error("Could not load joined clubs:", err);
            list.innerHTML = "<div class='card empty'>Could not load joined clubs.</div>";
        }
    }

    async function clearApplications() {
        if (!confirm("Delete all your applications?")) return;
        try {
            const list = id("applicationsList");
            if (list) list.innerHTML = "<div class='card empty'><i class='fa fa-spinner fa-spin'></i> Deleting...</div>";

            const { error } = await supabase.from(tableName).delete().eq("applicant_id", currentUser.id);
            if (error) throw error;

            await loadApplications();
        } catch (err) {
            console.error("Could not delete applications:", err);
            alert("Failed to delete: " + err.message);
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
            "<p class='hint'>" + escapeHtml(latest.proposed_name) + "</p>",
            "<div class='info'>",
            "<div class='info-row'><span class='info-key'>Status</span><span class='info-val'>" + escapeHtml(formatStatus(latest.status)) + "</span></div>",
            "<div class='info-row'><span class='info-key'>Purpose</span><span class='info-val'>" + escapeHtml(latest.club_purpose) + "</span></div>",
            "<div class='info-row'><span class='info-key'>Submitted</span><span class='info-val'>" + escapeHtml(formatDate(latest.created_at)) + "</span></div>",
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
                "<h3 class='card-title'>" + escapeHtml(application.proposed_name) + "</h3>",
                "<div class='card-time'>" + escapeHtml(formatDate(application.created_at)) + "</div>",
                "</div>",
                "<span class='" + statusClass(application.status) + "'>" + escapeHtml(formatStatus(application.status)) + "</span>",
                "</div>",
                "<div class='info'>",
                "<div class='info-row'><span class='info-key'>Purpose</span><span class='info-val'>" + escapeHtml(application.club_purpose) + "</span></div>",
                "<div class='info-row'><span class='info-key'>Idea</span><span class='info-val'>" + escapeHtml(application.proposed_description) + "</span></div>",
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
            const club = membership.club_applications;
            if (!club) return "";

            const roleDisplay = membership.role === 'leader' ? 'Club Leader' : 'Member';
            const roleClass = membership.role === 'leader' ? 'tag--approved' : 'tag--pending';
            const dashboardUrl = "clubdashboard.html?id=" + encodeURIComponent(club.id);

            return [
                "<a href='" + dashboardUrl + "' style='text-decoration: none; color: inherit; display: block; height: 100%;'>",
                "<article class='card' style='padding: 15px; cursor: pointer; transition: transform 0.2s ease, box-shadow 0.2s ease; height: 100%; display: flex; flex-direction: column; justify-content: center;'>",
                "<div style='display: flex; justify-content: space-between; align-items: center; gap: 10px;'>",
                "<h3 class='card-title' style='margin: 0; font-size: 1.25rem; word-break: break-word;'>" + escapeHtml(club.proposed_name) + "</h3>",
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