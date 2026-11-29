(function() {
    "use strict";

    const urlParams = new URLSearchParams(window.location.search);
    const clubId = urlParams.get("id");

    if (!clubId) {
        window.location.href = "explore.html";
        return;
    }

    let supabase = null;
    let currentUser = null;
    let isGlobalDeveloper = false;
    let userClubRole = null;
    let clubData = null;
    let membersData = [];
    let announcementsData = [];

    // error handler
    function showErrorOnScreen(msg) {
        const loader = document.getElementById("loadingState");
        if (loader) {
            loader.style.display = "block";
            loader.innerHTML = `<div class="card empty" style="margin-top: 50px; color: #ff4d4d; border: 1px solid #ff4d4d;"><i class="fa fa-exclamation-triangle"></i> Dashboard Error: ${msg}</div>`;
        }
        const dash = document.getElementById("dashboardContent");
        if (dash) dash.setAttribute("hidden", "true");
    }

    async function init() {
        try {
            // Check for Supabase inside the function so it has time to load
            supabase = window.supabaseClient || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);
            if (!supabase) throw new Error("Database connection failed. Please refresh the page.");

            const { data: { user }, error: authErr } = await supabase.auth.getUser();
            if (authErr || !user) {
                window.location.href = "userlogin.html";
                return;
            }
            currentUser = user;

            // check global dev role
            const { data: profile } = await supabase
                .from("profiles")
                .select("role")
                .eq("id", user.id)
                .single();

            isGlobalDeveloper = profile && ["admin", "founder", "developer"].includes(profile.role?.toLowerCase());

            // Check sclub membership
            const { data: member } = await supabase
                .from("club_members")
                .select("role")
                .eq("club_id", clubId)
                .eq("user_id", user.id)
                .single();

            if (member) {
                userClubRole = member.role;
            }

            if (!member && !isGlobalDeveloper) {
                window.location.href = `exploreclubdashboard.html?id=${clubId}`;
                return;
            }

            await fetchClubData();
        } catch (err) {
            console.error(err);
            showErrorOnScreen(err.message || "Failed to initialize.");
        }
    }

    async function fetchClubData() {
        try {
            // get club info and details
            const { data: appData, error: clubErr } = await supabase
                .from("club_applications")
                .select("*, club_details(*)")
                .eq("id", clubId)
                .single();

            if (clubErr) throw new Error(clubErr.message);
            if (!appData) throw new Error("Club not found.");

            clubData = appData;

            // get members
            const { data: mData, error: memErr } = await supabase
                .from("club_members")
                .select("user_id, role, joined_at, profiles(username)")
                .eq("club_id", clubId);

            if (memErr) throw new Error(memErr.message);
            membersData = mData || [];

            // get announcements
            const { data: aData, error: annErr } = await supabase
                .from("club_announcements")
                .select("*, profiles(username)")
                .eq("club_id", clubId)
                .order("created_at", { ascending: false });

            if (annErr) throw new Error(annErr.message);
            announcementsData = aData || [];

            render();
            setupEventListeners();
        } catch (err) {
            console.error(err);
            showErrorOnScreen(err.message);
        }
    }

    function render() {
        const detailsList = clubData.club_details || [];
        const details = detailsList[0] || {};

        const loader = document.getElementById("loadingState");
        const dashboard = document.getElementById("dashboardContent");
        if (loader) loader.style.display = "none";
        if (dashboard) dashboard.removeAttribute("hidden");

        document.getElementById("clubName").textContent = clubData.proposed_name || "Unknown Club";
        document.getElementById("clubCategory").textContent = details.category || "General";
        document.getElementById("clubDescription").textContent = clubData.proposed_description || "";
        document.getElementById("clubPurpose").textContent = clubData.club_purpose || "";
        document.getElementById("clubMeetingTime").textContent = details.meeting_time || "TBD";
        document.getElementById("clubLocation").textContent = details.location || "TBD";

        const chatBtn = document.getElementById("clubChatBtn");
        if (chatBtn) {
            chatBtn.href = `clubchat.html?id=${clubId}`;
        }

        const roleBadge = document.getElementById("userRoleBadge");
        if (userClubRole === "leader" || isGlobalDeveloper) {
            roleBadge.innerHTML = `<i class="fa fa-star"></i> You are a Club Leader`;
        } else {
            roleBadge.innerHTML = `<i class="fa fa-user"></i> You are a Member`;
        }

        const isLeader = userClubRole === "leader" || isGlobalDeveloper;
        const leaderControls = document.getElementById("leaderControls");

        if (isLeader) {
            if (leaderControls) leaderControls.removeAttribute("hidden");
            document.getElementById("editCategory").value = details.category || "";
            document.getElementById("editMeetingTime").value = details.meeting_time || "";
            document.getElementById("editLocation").value = details.location || "";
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
            if (isLeader || ann.author_id === currentUser.id) {
                deleteBtn = `<button class="btn btn-ghost btn-sm delete-announcement-btn" data-id="${ann.id}" style="float: right;"><i class="fa fa-trash"></i> Delete</button>`;
            }

            div.innerHTML = `
                <div class="card-head">
                    <div>
                        <h3 class="card-title">${ann.title}</h3>
                        <div class="card-time">Posted by ${ann.profiles?.username || 'Unknown'} on ${new Date(ann.created_at).toLocaleDateString()}</div>
                    </div>
                    ${deleteBtn}
                </div>
                <div style="margin-top: 10px;">${ann.content}</div>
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
            const isMemberLeader = m.role === "leader";
            const roleDisplay = isMemberLeader ? "Club Leader" : "Member";
            const roleClass = isMemberLeader ? "tag--approved" : "tag--pending";

            let actions = "";
            if (isLeader && m.user_id !== currentUser.id) {
                actions = `
                    <div style="margin-top: 15px; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 10px;">
                        <button class="btn btn-ghost btn-sm make-leader-btn" data-id="${m.user_id}">Make Leader</button>
                        <button class="btn btn-ghost btn-sm remove-member-btn" style="color: #ff4d4d;" data-id="${m.user_id}">Remove</button>
                    </div>
                `;
            }

            div.innerHTML = `
                <div class="card-head">
                    <div>
                        <h3 class="card-title">${m.profiles?.username || 'Unknown'}</h3>
                        <div class="card-time">Joined: ${new Date(m.joined_at).toLocaleDateString()}</div>
                    </div>
                    <span class="tag ${roleClass}">${roleDisplay}</span>
                </div>
                ${actions}
            `;
            container.appendChild(div);
        });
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

                await supabase
                    .from("club_details")
                    .update({ category, meeting_time: meetingTime, location, updated_at: new Date().toISOString() })
                    .eq("club_id", clubId);

                // Close modal after saving
                $('#leaderSettingsModal').modal('hide');
                await fetchClubData();
            });
        }

        const postForm = document.getElementById("postAnnouncementForm");
        if(postForm) {
            postForm.addEventListener("submit", async function(e) {
                e.preventDefault();
                const title = document.getElementById("announceTitle").value.trim();
                const content = document.getElementById("announceContent").value.trim();

                await supabase
                    .from("club_announcements")
                    .insert([{ club_id: clubId, author_id: currentUser.id, title, content }]);

                this.reset();
                $('#leaderSettingsModal').modal('hide');
                await fetchClubData();
            });
        }

        // club leave with prot from leader leaving
        const leaveBtn = document.getElementById("leaveClubBtn");
        if(leaveBtn) {
            leaveBtn.addEventListener("click", async function() {
                if (userClubRole === "leader") {
                    const leaderCount = membersData.filter(m => m.role === "leader").length;

                    if (leaderCount === 1) {
                        if (membersData.length > 1) {
                            alert("You are the only Club Leader! You must promote another member to Leader before you can leave.");
                            return;
                        } else {
                            const confirmAbandon = confirm("You are the only member left. If you leave, the club will be permanently abandoned. Are you absolutely sure?");
                            if (!confirmAbandon) return;
                        }
                    }
                }

                if (confirm("Are you sure you want to leave this club?")) {
                    await supabase.from("club_members").delete().eq("club_id", clubId).eq("user_id", currentUser.id);
                    window.location.href = "explore.html";
                }
            });
        }

        document.body.addEventListener("click", async function(e) {
            if (e.target.closest(".delete-announcement-btn")) {
                const btn = e.target.closest(".delete-announcement-btn");
                const annId = btn.getAttribute("data-id");
                if (confirm("Delete this announcement?")) {
                    await supabase.from("club_announcements").delete().eq("id", annId);
                    await fetchClubData();
                }
            }

            if (e.target.closest(".make-leader-btn")) {
                const btn = e.target.closest(".make-leader-btn");
                const targetUserId = btn.getAttribute("data-id");
                if (confirm("Promote this member to Club Leader?")) {
                    await supabase.from("club_members").update({ role: "leader" }).eq("club_id", clubId).eq("user_id", targetUserId);
                    await fetchClubData();
                }
            }

            if (e.target.closest(".remove-member-btn")) {
                const btn = e.target.closest(".remove-member-btn");
                const targetUserId = btn.getAttribute("data-id");
                if (confirm("Remove this member from the club?")) {
                    await supabase.from("club_members").delete().eq("club_id", clubId).eq("user_id", targetUserId);
                    await fetchClubData();
                }
            }
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }

})();