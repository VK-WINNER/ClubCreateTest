(function () {
    "use strict";

    const APPLICATIONS_TABLE = "club_applications";
    const MEMBERS_TABLE = "club_members";
    const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    let clubId = "";
    let currentUser = null;
    let club = null;
    let messageTimer = null;

    function id(name) {
        return document.getElementById(name);
    }

    function escapeHtml(value) {
        return String(value == null ? "" : value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function getSupabase() {
        if (!window.supabaseClient) {
            throw new Error("Supabase is not configured. Check supabase-config.js.");
        }
        return window.supabaseClient;
    }

    function firstRecord(value) {
        if (Array.isArray(value)) {
            return value[0] || {};
        }
        return value || {};
    }

    function asArray(value) {
        if (Array.isArray(value)) {
            return value;
        }
        if (value && typeof value === "object") {
            return [value];
        }
        return [];
    }

    function formatDate(value) {
        if (!value) {
            return "";
        }
        const date = new Date(value);
        if (isNaN(date.getTime())) {
            return "";
        }
        return date.toLocaleDateString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric"
        });
    }

    function initials(name) {
        const parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
        if (parts.length === 0) {
            return "?";
        }
        if (parts.length === 1) {
            return parts[0].slice(0, 2).toUpperCase();
        }
        const firstInitial = parts[0].charAt(0);
        const lastInitial = parts[parts.length - 1].charAt(0);
        return (firstInitial + lastInitial).toUpperCase();
    }

    async function getCurrentUser() {
        const client = getSupabase();
        if (!client.auth || typeof client.auth.getUser !== "function") {
            return null;
        }
        try {
            const result = await client.auth.getUser();
            if (result.error) {
                return null;
            }
            return result.data && result.data.user ? result.data.user : null;
        } catch (error) {
            return null;
        }
    }

    async function getClub(clubUuid) {
        const client = getSupabase();
        const result = await client
            .from(APPLICATIONS_TABLE)
            .select("id, proposed_name, proposed_description, club_purpose, status, created_at, club_details(*), club_announcements(*), club_members(*, profiles(username))")
            .eq("id", clubUuid)
            .maybeSingle();

        if (result.error) {
            throw result.error;
        }
        if (!result.data) {
            return null;
        }

        const status = String(result.data.status || "").toLowerCase();
        if (status !== "accepted" && status !== "approved") {
            return null;
        }

        return result.data;
    }

    async function joinClub(clubUuid, user) {
        const client = getSupabase();
        const result = await client.from(MEMBERS_TABLE).insert({
            club_id: clubUuid,
            user_id: user.id,
            role: "member"
        });
        if (result.error && result.error.code !== "23505") {
            throw result.error;
        }
    }

    async function leaveClub(clubUuid, user) {
        const client = getSupabase();
        const result = await client
            .from(MEMBERS_TABLE)
            .delete()
            .match({ club_id: clubUuid, user_id: user.id });
        if (result.error) {
            throw result.error;
        }
    }

    function normalizeClub(row) {
        const details = firstRecord(row.club_details);
        const members = asArray(row.club_members).map(function (member) {
            const profile = firstRecord(member && member.profiles);
            return {
                user_id: member ? member.user_id : "",
                role: String((member && member.role) || "member").toLowerCase(),
                joined_at: member ? member.joined_at : "",
                username: profile.username || "Member"
            };
        });
        const announcements = asArray(row.club_announcements)
            .slice()
            .sort(function (a, b) {
                const aTime = a && a.created_at ? new Date(a.created_at).getTime() : 0;
                const bTime = b && b.created_at ? new Date(b.created_at).getTime() : 0;
                return bTime - aTime;
            });

        return {
            id: row.id,
            name: row.proposed_name || "Untitled Club",
            description: row.proposed_description || "",
            purpose: row.club_purpose || "",
            category: details.category || "General",
            meeting_time: details.meeting_time || "TBD",
            location: details.location || "TBD",
            created_at: row.created_at || "",
            members: members,
            member_count: members.length,
            announcements: announcements,
            is_member: false,
            is_leader: false
        };
    }

    function decorateMembership(user) {
        if (!club) {
            return;
        }
        club.is_member = false;
        club.is_leader = false;
        if (!user) {
            return;
        }

        const membership = club.members.find(function (member) {
            return member && member.user_id === user.id;
        }) || null;

        club.is_member = !!membership;
        club.is_leader = !!(membership && membership.role === "leader");
    }

    function setMessage(text, type) {
        const target = id("previewMessage");
        if (!target) {
            return;
        }
        target.textContent = text;
        target.className = type ? "msg msg--" + type : "msg";
        window.clearTimeout(messageTimer);
        if (text) {
            messageTimer = window.setTimeout(function () {
                target.textContent = "";
                target.className = "msg";
            }, 5000);
        }
    }

    function toggleState(state) {
        if (id("loadingState")) {
            id("loadingState").hidden = state !== "loading";
        }
        if (id("notFoundState")) {
            id("notFoundState").hidden = state !== "notFound";
        }
        if (id("clubContent")) {
            id("clubContent").hidden = state !== "content";
        }
    }

    function setText(name, value) {
        const target = id(name);
        if (target) {
            target.textContent = value;
        }
    }

    function renderInfo(targetName, rows) {
        const target = id(targetName);
        if (!target) {
            return;
        }
        target.innerHTML = rows.map(function (row) {
            return [
                '<div class="info-row">',
                '<span class="info-key">' + escapeHtml(row[0]) + "</span>",
                '<span class="info-val">' + escapeHtml(row[1]) + "</span>",
                "</div>"
            ].join("");
        }).join("");
    }

    function renderDetails() {
        renderInfo("clubDetails", [
            ["Meeting time", club.meeting_time],
            ["Location", club.location],
            ["Listed since", formatDate(club.created_at) || "—"]
        ]);
    }

    function renderHighlights() {
        renderInfo("clubHighlights", [
            ["Category", club.category],
            ["Members", String(club.member_count)],
            ["Announcements", String(club.announcements.length)]
        ]);
    }

    function render() {
        if (!club) {
            return;
        }

        setText("clubName", club.name);
        setText("clubCategory", club.category);
        setText("clubDescription", club.description || "No description provided.");
        setText("clubPurpose", club.purpose || "No purpose statement provided.");
        setText("heroMeetingTime", club.meeting_time);
        setText("heroLocation", club.location);
        setText("memberCount", String(club.member_count));

        renderDetails();
        renderHighlights();
        renderAnnouncements();
        renderMembers();
        renderMembership();
        toggleState("content");
    }

    function renderAnnouncements() {
        const target = id("announcementsList");
        if (!target) {
            return;
        }

        if (!club.announcements.length) {
            target.innerHTML = '<div class="card empty">No announcements posted yet.</div>';
            return;
        }

        target.innerHTML = club.announcements.map(function (item) {
            const posted = formatDate(item && item.created_at);
            return [
                '<article class="card">',
                '<div class="card-head">',
                '<strong>' + escapeHtml((item && item.title) || "Update") + "</strong>",
                posted ? '<span class="card-time">' + escapeHtml(posted) + "</span>" : "",
                "</div>",
                "<p>" + escapeHtml((item && item.content) || "") + "</p>",
                "</article>"
            ].join("");
        }).join("");
    }

    function renderMembers() {
        const target = id("membersList");
        if (!target) {
            return;
        }

        if (!club.members.length) {
            target.innerHTML = '<div class="card empty">No members yet.</div>';
            return;
        }

        target.innerHTML = club.members.map(function (member) {
            const isLeader = member.role === "leader";
            return [
                '<div class="member">',
                '<span class="avatar">' + escapeHtml(initials(member.username)) + "</span>",
                '<div class="member-info">',
                "<strong>" + escapeHtml(member.username) + "</strong>",
                "<span>" + (isLeader ? "Club Leader" : "Member") + "</span>",
                "</div>",
                "</div>"
            ].join("");
        }).join("");
    }

    function renderMembership() {
        const status = id("membershipStatus");
        const detail = id("membershipDetail");
        const button = id("membershipButton");
        const dashboardLink = id("openDashboardLink");
        if (!button) {
            return;
        }

        button.disabled = false;
        button.className = "btn btn-success";
        button.innerHTML = '<i class="fa fa-user-plus"></i> Join Club';
        button.setAttribute("data-action", "join");

        if (dashboardLink) {
            dashboardLink.hidden = !club.is_member;
            dashboardLink.href = "clubdashboard.html?id=" + encodeURIComponent(clubId);
        }

        if (!currentUser) {
            if (status) {
                status.textContent = "Sign in to join";
            }
            if (detail) {
                detail.textContent = "Log in to become a member of this club.";
            }
            return;
        }
        if (club.is_leader) {
            if (status) {
                status.textContent = "Club Leader";
            }
            if (detail) {
                detail.textContent = "You lead this club.";
            }
            button.disabled = true;
            button.className = "btn btn-default";
            button.innerHTML = ' Club Leader';
            button.removeAttribute("data-action");
            return;
        }
        if (club.is_member) {
            if (status) {
                status.textContent = "Joined";
            }
            if (detail) {
                detail.textContent = "You are a member of this club.";
            }
            button.className = "btn btn-danger";
            button.innerHTML = ' Leave Club';
            button.setAttribute("data-action", "leave");
            return;
        }
        if (status) {
            status.textContent = "Open to join";
        }
        if (detail) {
            detail.textContent = "Join to access the full club dashboard.";
        }
    }
    async function refreshClub() {
        const row = await getClub(clubId);
        if (!row) {
            toggleState("notFound");
            return false;
        }
        club = normalizeClub(row);
        decorateMembership(currentUser);
        render();
        return true;
    }
    async function handleMembershipClick() {
        const button = id("membershipButton");
        if (!button || button.disabled || !club) {
            return;
        }
        const action = button.getAttribute("data-action");
        if (!action) {
            return;
        }
        if (!currentUser) {
            window.location.href = "userlogin.html";
            return;
        }
        const original = button.innerHTML;
        button.disabled = true;
        button.innerHTML = ' ' + (action === "leave" ? "Leaving..." : "Joining...");
        try {
            if (action === "leave") {
                await leaveClub(clubId, currentUser);
                setMessage("You left the club.", "success");
            } else {
                await joinClub(clubId, currentUser);
                setMessage("You joined the club!", "success");
            }
            await refreshClub();
        } catch (error) {
            button.disabled = false;
            button.innerHTML = original;
            setMessage(error.message || "Could not update membership.", "error");
        }
    }
    async function init() {
        const params = new URLSearchParams(window.location.search);
        const rawId = (params.get("id") || "").trim();
        if (!rawId || !UUID_PATTERN.test(rawId)) {
            toggleState("notFound");
            return;
        }
        clubId = rawId;
        toggleState("loading");
        try {
            currentUser = await getCurrentUser();
            await refreshClub();
        } catch (error) {
            toggleState("notFound");
            setMessage(error.message || "Could not load club.", "error");
        }
        const button = id("membershipButton");
        if (button) {
            button.addEventListener("click", handleMembershipClick);
        }
        if (window.supabaseClient && window.supabaseClient.auth) {
            window.supabaseClient.auth.onAuthStateChange(function (event) {
                if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
                    getCurrentUser().then(function (user) {
                        currentUser = user;
                        decorateMembership(currentUser);
                        if (club) {
                            render();
                        }
                    });
                }
            });
        }
    }
    document.addEventListener("DOMContentLoaded", init);
})();
