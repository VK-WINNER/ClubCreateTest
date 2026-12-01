(function() {
    "use strict";

    const urlParams = new URLSearchParams(window.location.search);
    const clubId = urlParams.get("id");

    if (!clubId) {
        window.location.href = "explore.html";
        return;
    }

    let currentUser = null;
    let userClubRole = null;
    let clubData = null;
    let membersData = [];
    let announcementsData = [];
    let liveSocket = null;

    function escapeHtml(value) {
        return String(value == null ? "" : value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function isLeaderRole(role) {
        return role === "owner" || role === "admin";
    }

    // error handler
    function showErrorOnScreen(msg) {
        const loader = document.getElementById("loadingState");
        if (loader) {
            loader.style.display = "block";
            loader.innerHTML = `<div class="card empty" style="margin-top: 50px; color: #ff4d4d; border: 1px solid #ff4d4d;"><i class="fa fa-exclamation-triangle"></i> Dashboard Error: ${escapeHtml(msg)}</div>`;
        }
        const dash = document.getElementById("dashboardContent");
        if (dash) dash.setAttribute("hidden", "true");
    }

    async function init() {
        try {
            const user = window.clubsApi.currentUser();
            if (!user) {
                window.location.href = "userlogin.html";
                return;
            }
            currentUser = { id: Number(user.userId) };

            await fetchClubData();
        } catch (err) {
            console.error(err);
            showErrorOnScreen(err.message || "Failed to initialize.");
        }
    }

    function fetchAnnouncements() {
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
                socket = window.clubsApi.openClubSocket(clubId);
            } catch (error) {
                done([]);
                return;
            }
            socket.on("announcements", function (list) { done(list); });
            socket.on("connect_error", function () { done([]); });
            window.setTimeout(function () { done([]); }, 5000);
        });
    }

    function startLiveSocket() {
        if (liveSocket) return;
        try {
            liveSocket = window.clubsApi.openClubSocket(clubId);
        } catch (error) {
            return;
        }
        liveSocket.on("announcement", function (record) {
            if (!record || announcementsData.some(function (a) { return a.id === record.id; })) return;
            announcementsData.unshift(record);
            renderAnnouncements(isLeaderRole(userClubRole));
        });
        liveSocket.on("removed", function () {
            window.location.href = "explore.html";
        });
    }

    async function fetchClubData() {
        try {
            // get club info, details and own role
            const clubs = await window.clubsApi.myClubs();
            const mine = clubs.find(function (c) { return String(c.club_id) === String(clubId); });

            if (!mine || mine.status !== "approved") {
                window.location.href = `exploreclubdashboard.html?id=${clubId}`;
                return;
            }

            clubData = mine;
            userClubRole = mine.role;

            membersData = await window.clubsApi.clubMembers(Number(clubId));
            announcementsData = (await fetchAnnouncements()).slice().sort(function (a, b) { return (b.sent || 0) - (a.sent || 0); });

            render();
            setupEventListeners();
            startLiveSocket();
        } catch (err) {
            console.error(err);
            showErrorOnScreen(err.message);
        }
    }

    async function refreshData() {
        const clubs = await window.clubsApi.myClubs();
        const mine = clubs.find(function (c) { return String(c.club_id) === String(clubId); });
        if (!mine) {
            window.location.href = "explore.html";
            return;
        }
        clubData = mine;
        userClubRole = mine.role;
        membersData = await window.clubsApi.clubMembers(Number(clubId));
        announcementsData = (await fetchAnnouncements()).slice().sort(function (a, b) { return (b.sent || 0) - (a.sent || 0); });
        render();
    }

    function render() {
        const loader = document.getElementById("loadingState");
        const dashboard = document.getElementById("dashboardContent");
        if (loader) loader.style.display = "none";
        if (dashboard) dashboard.removeAttribute("hidden");

        const categories = clubData.categories || [];
        const times = clubData.times || [];

        document.getElementById("clubName").textContent = clubData.name || "Unknown Club";
        document.getElementById("clubCategory").textContent = categories.join(", ") || "General";
        document.getElementById("clubDescription").textContent = clubData.about || "";
        document.getElementById("clubPurpose").textContent = "";
        document.getElementById("clubMeetingTime").textContent = times.join(", ") || "TBD";
        document.getElementById("clubLocation").textContent = clubData.location || "TBD";

        const chatBtn = document.getElementById("clubChatBtn");
        if (chatBtn) {
            chatBtn.href = `clubchat.html?id=${clubId}`;
        }

        const roleBadge = document.getElementById("userRoleBadge");
        const isLeader = isLeaderRole(userClubRole);
        if (isLeader) {
            roleBadge.innerHTML = `<i class="fa fa-star"></i> You are a Club Leader`;
        } else {
            roleBadge.innerHTML = `<i class="fa fa-user"></i> You are a Member`;
        }

        const leaderControls = document.getElementById("leaderControls");

        if (isLeader) {
            if (leaderControls) leaderControls.removeAttribute("hidden");
            document.getElementById("editCategory").value = categories.join(", ");
            document.getElementById("editMeetingTime").value = times.join(", ");
            document.getElementById("editLocation").value = clubData.location || "";
        } else {
            if (leaderControls) leaderControls.setAttribute("hidden", "true");
        }

        renderAnnouncements(isLeader);
        renderMembers(isLeader);
    }

    function renderAnnouncements(isLeader) {
        const container = document.getElementById("announcementsList");
        container.innerHTML = "";

        if (announcementsData.length === 0) {
            container.innerHTML = "<div class='card empty'>No announcements yet.</div>";
            return;
        }

        announcementsData.forEach(ann => {
            const div = document.createElement("article");
            div.className = "card";

            let deleteBtn = "";
            if (isLeader || ann.user_id === currentUser.id) {
                deleteBtn = `<button class="btn btn-ghost btn-sm delete-announcement-btn" data-id="${escapeHtml(ann.id)}" style="float: right;"><i class="fa fa-trash"></i> Delete</button>`;
            }

            div.innerHTML = `
                <div class="card-head">
                    <div>
                        <h3 class="card-title">${escapeHtml(ann.title || "Update")}</h3>
                        <div class="card-time">Posted by ${escapeHtml(ann.username || 'Unknown')} on ${new Date((ann.sent || 0) * 1000).toLocaleDateString()}</div>
                    </div>
                    ${deleteBtn}
                </div>
                <div style="margin-top: 10px;">${escapeHtml(ann.message)}</div>
            `;
            container.appendChild(div);
        });
    }

    function renderMembers(isLeader) {
        const container = document.getElementById("membersList");
        container.innerHTML = "";

        membersData.forEach(m => {
            const div = document.createElement("article");
            div.className = "card";
            const isMemberLeader = isLeaderRole(m.role);
            const roleDisplay = isMemberLeader ? "Club Leader" : "Member";
            const roleClass = isMemberLeader ? "tag--approved" : "tag--pending";

            let actions = "";
            if (isLeader && m.user_id !== currentUser.id && m.role !== "owner") {
                const canPromote = userClubRole === "owner" && m.role === "member";
                const canRemove = userClubRole === "owner" || m.role === "member";
                actions = `
                    <div style="margin-top: 15px; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 10px;">
                        ${canPromote ? `<button class="btn btn-ghost btn-sm make-leader-btn" data-id="${m.user_id}">Make Leader</button>` : ""}
                        ${canRemove ? `<button class="btn btn-ghost btn-sm remove-member-btn" style="color: #ff4d4d;" data-id="${m.user_id}">Remove</button>` : ""}
                    </div>
                `;
            }

            div.innerHTML = `
                <div class="card-head">
                    <div>
                        <h3 class="card-title">${escapeHtml(m.username || 'Unknown')}</h3>
                    </div>
                    <span class="tag ${roleClass}">${roleDisplay}</span>
                </div>
                ${actions}
            `;
            container.appendChild(div);
        });
    }

    function splitList(value) {
        return value.split(",").map(function (item) { return item.trim(); }).filter(Boolean);
    }

    function setupEventListeners() {
        // Edit details
        const editForm = document.getElementById("editDetailsForm");
        if(editForm) {
            editForm.addEventListener("submit", async function(e) {
                e.preventDefault();
                const category = document.getElementById("editCategory").value.trim();
                const meetingTime = document.getElementById("editMeetingTime").value.trim();
                const location = document.getElementById("editLocation").value.trim();

                try {
                    await window.clubsApi.setClubDetails(Number(clubId), {
                        categories: splitList(category),
                        times: splitList(meetingTime),
                        location: location
                    });
                    // Close modal after saving
                    $('#leaderSettingsModal').modal('hide');
                    await refreshData();
                } catch (err) {
                    alert("Could not save details: " + err.message);
                }
            });
        }

        const postForm = document.getElementById("postAnnouncementForm");
        if(postForm) {
            postForm.addEventListener("submit", async function(e) {
                e.preventDefault();
                const title = document.getElementById("announceTitle").value.trim();
                const content = document.getElementById("announceContent").value.trim();
                if (!title || !content) return;

                if (!liveSocket || !liveSocket.connected) {
                    alert("Not connected to the club server. Please try again.");
                    return;
                }
                liveSocket.emit("announcement", { title: title, message: content });

                this.reset();
                $('#leaderSettingsModal').modal('hide');
                window.setTimeout(function () {
                    refreshData().catch(function (err) { console.error(err); });
                }, 700);
            });
        }

        // club leave with prot from leader leaving
        const leaveBtn = document.getElementById("leaveClubBtn");
        if(leaveBtn) {
            leaveBtn.addEventListener("click", async function() {
                if (userClubRole === "owner") {
                    alert("Owners cannot leave their club.");
                    return;
                }

                if (confirm("Are you sure you want to leave this club?")) {
                    try {
                        await window.clubsApi.leaveClub(Number(clubId));
                        window.location.href = "explore.html";
                    } catch (err) {
                        alert("Could not leave club: " + err.message);
                    }
                }
            });
        }

        document.body.addEventListener("click", async function(e) {
            try {
                if (e.target.closest(".delete-announcement-btn")) {
                    const btn = e.target.closest(".delete-announcement-btn");
                    const annId = Number(btn.getAttribute("data-id"));
                    if (confirm("Delete this announcement?")) {
                        await window.clubsApi.deleteAnnouncement(Number(clubId), annId);
                        await refreshData();
                    }
                }

                if (e.target.closest(".make-leader-btn")) {
                    const btn = e.target.closest(".make-leader-btn");
                    const targetUserId = Number(btn.getAttribute("data-id"));
                    if (confirm("Promote this member to Club Leader?")) {
                        await window.clubsApi.promoteMember(Number(clubId), targetUserId);
                        await refreshData();
                    }
                }

                if (e.target.closest(".remove-member-btn")) {
                    const btn = e.target.closest(".remove-member-btn");
                    const targetUserId = Number(btn.getAttribute("data-id"));
                    if (confirm("Remove this member from the club?")) {
                        await window.clubsApi.removeMember(Number(clubId), targetUserId);
                        await refreshData();
                    }
                }
            } catch (err) {
                alert(err.message);
            }
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }

})();
