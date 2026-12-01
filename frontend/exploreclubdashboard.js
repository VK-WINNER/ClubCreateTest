(function () {
    "use strict";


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
        const user = window.clubsApi.currentUser();
        return user ? { id: Number(user.userId) } : null;
    }

    async function getClub(clubIdValue) {
        const clubs = await window.clubsApi.listPublicClubs();
        return clubs.find(function (row) { return String(row.id) === String(clubIdValue); }) || null;
    }

    async function joinClub(clubIdValue) {
        await window.clubsApi.joinClub(Number(clubIdValue));
    }

    async function leaveClub(clubIdValue) {
        await window.clubsApi.leaveClub(Number(clubIdValue));
    }

    async function getMembers(clubIdValue) {
        try {
            return await window.clubsApi.clubMembers(Number(clubIdValue));
        } catch (error) {
            return [];
        }
    }

    function getAnnouncements(clubIdValue) {
        return new Promise(function (resolve) {
            let socket = null;
            let finished = false;
            function done(list) {
                if (finished) return;
                finished = true;
                if (socket) socket.close();
                resolve(list || []);
            }
            try {
                socket = window.clubsApi.openClubSocket(clubIdValue);
            } catch (error) {
                done([]);
                return;
            }
            socket.on("announcements", function (list) { done(list); });
            socket.on("connect_error", function () { done([]); });
            window.setTimeout(function () { done([]); }, 4000);
        });
    }

    function normalizeClub(row, memberRows, announcementRows) {
        const categories = asArray(row.categories);
        const times = asArray(row.times);
        const owners = asArray(row.owner_id);
        const memberIds = asArray(row.member_ids);
        const members = memberRows.map(function (member) {
            return {
                user_id: member.user_id,
                role: String(member.role || "member").toLowerCase(),
                username: member.username || "Member"
            };
        });
        const total = memberIds.length + owners.filter(function (owner) { return memberIds.indexOf(owner) === -1; }).length;
        const announcements = announcementRows.slice().sort(function (a, b) { return (b.sent || 0) - (a.sent || 0); });

        return {
            id: row.id,
            name: row.name || "Untitled Club",
            description: row.about || "",
            purpose: "",
            category: categories[0] || "General",
            meeting_time: times.join(", ") || "TBD",
            location: row.location || "TBD",
            owners: owners,
            member_ids: memberIds,
            members: members,
            member_count: total,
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
        club.is_leader = club.owners.indexOf(user.id) !== -1;
        club.is_member = club.is_leader || club.member_ids.indexOf(user.id) !== -1;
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

    function render() {
        if (!club) {
            return;
        }

        setText("clubName", club.name);
        setText("clubCategory", club.category);
        setText("clubDescription", club.description || "No description provided.");
        setText("clubPurpose", club.purpose || "No purpose statement provided.");
        setText("clubMeetingTime", club.meeting_time);
        setText("clubLocation", club.location);
        setText("memberCount", String(club.member_count));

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
            const posted = formatDate(item && item.sent ? item.sent * 1000 : "");
            return [
                '<article class="card">',
                '<div class="card-head">',
                '<strong>' + escapeHtml((item && item.title) || "Update") + "</strong>",
                posted ? '<span class="card-time">' + escapeHtml(posted) + "</span>" : "",
                "</div>",
                "<p>" + escapeHtml((item && item.message) || "") + "</p>",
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
            const isLeader = member.role === "owner" || member.role === "admin";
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
        const preview = normalizeClub(row, [], []);
        club = preview;
        decorateMembership(currentUser);
        if (club.is_member) {
            const results = await Promise.all([getMembers(clubId), getAnnouncements(clubId)]);
            club = normalizeClub(row, results[0], results[1]);
            decorateMembership(currentUser);
        }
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
                await leaveClub(clubId);
                setMessage("You left the club.", "success");
            } else {
                await joinClub(clubId);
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
        if (!rawId) {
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
    }
    document.addEventListener("DOMContentLoaded", init);
})();
