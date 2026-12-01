(function () {
    "use strict";

    const APPLICATIONS_TABLE = "club_applications";
    const MEMBERS_TABLE = "club_members";

    let allClubs = [];
    let currentUser = null;
    let searchTerm = "";
    let selectedCategory = "all";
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

    const CATEGORY_CLASSES = {
        "technology": "cat-tech",
        "arts-and-media": "cat-arts",
        "sports-and-fitness": "cat-sports",
        "academic": "cat-academic",
        "community-service": "cat-service",
        "culture": "cat-culture",
        "general": "cat-general"
    };

    function categoryClass(value) {
        const slug = String(value || "general")
            .toLowerCase()
            .replace(/&/g, "and")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
        return CATEGORY_CLASSES[slug] || "cat-general";
    }

    async function ensureUser() {
        if (currentUser) return currentUser;
        const user = window.clubsApi.currentUser();
        currentUser = user ? { id: Number(user.userId) } : null;
        return currentUser;
    }

    function normalizeClub(row) {
        const categories = Array.isArray(row.categories) ? row.categories : [];
        const times = Array.isArray(row.times) ? row.times : [];
        const members = Array.isArray(row.member_ids) ? row.member_ids : [];
        const owners = Array.isArray(row.owner_id) ? row.owner_id : [];
        return {
            id: row.id,
            name: row.name || "Untitled club",
            description: row.about || "",
            purpose: "",
            category: categories[0] || "General",
            meeting_time: times.join(", "),
            location: row.location || "",
            status: "approved",
            created_at: row.created || "",
            members: members,
            owners: owners,
            member_count: members.length + owners.filter(function (owner) { return members.indexOf(owner) === -1; }).length,
            is_member: false,
            is_leader: false
        };
    }

    function decorateMembership(club, user) {
        club.is_member = false;
        club.is_leader = false;
        if (!user) return club;
        club.is_leader = club.owners.indexOf(user.id) !== -1;
        club.is_member = club.is_leader || club.members.indexOf(user.id) !== -1;
        return club;
    }

    async function getAcceptedClubs() {
        const clubs = await window.clubsApi.listPublicClubs();
        return clubs.map(normalizeClub).sort(function (a, b) { return a.name.localeCompare(b.name); });
    }

    async function joinClub(clubId) {
        await window.clubsApi.joinClub(Number(clubId));
    }

    async function leaveClub(clubId) {
        await window.clubsApi.leaveClub(Number(clubId));
    }

    function setMessage(text, type) {
        const target = id("clubMessage");
        if (!target) return;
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

    function renderSummary() {
        const total = allClubs.length;
        const joined = allClubs.filter(function (club) { return club.is_member; }).length;
        const available = id("availableCount");
        const joinedCount = id("joinedCount");
        const summaryText = id("clubSummaryText");
        const hint = id("membershipHint");

        if (available) available.textContent = String(total);
        if (joinedCount) joinedCount.textContent = String(joined);
        if (summaryText) {
            summaryText.textContent = currentUser
                ? joined + " joined • " + total + " approved clubs"
                : total + " approved clubs • sign in to join";
        }
        if (hint) {
            hint.innerHTML = currentUser
                ? '<i class="fa fa-refresh"></i> Join or leave and both pages stay in sync'
                : '<i class="fa fa-lock"></i> <a href="userlogin.html">Sign in</a> to join clubs';
        }
    }

    function getFilteredClubs() {
        const term = searchTerm.trim().toLowerCase();
        return allClubs.filter(function (club) {
            const matchesCategory = selectedCategory === "all" || club.category === selectedCategory;
            const haystack = [
                club.name,
                club.category,
                club.description,
                club.purpose,
                club.location,
                club.meeting_time
            ].join(" ").toLowerCase();
            return matchesCategory && (!term || haystack.indexOf(term) !== -1);
        });
    }

    function clubCardTemplate(club) {
        const clubId = escapeHtml(String(club.id));
        const joined = !!club.is_member;
        const category = club.category || "General";
        const meta = [];

        if (club.meeting_time) {
            meta.push('<span><i class="fa fa-calendar"></i> ' + escapeHtml(club.meeting_time) + '</span>');
        }
        if (club.location) {
            meta.push('<span><i class="fa fa-map-marker"></i> ' + escapeHtml(club.location) + '</span>');
        }

        const actionButton = '<button type="button" class="btn ' + (joined ? "btn-danger" : "btn-success") + '" data-action="' + (joined ? "leave-club" : "join-club") + '" data-club-id="' + clubId + '" aria-pressed="' + joined + '">' +
            '<i class="fa ' + (joined ? "fa-user-times" : "fa-user-plus") + '"></i> ' + (joined ? "Leave Club" : "Join Club") +
            '</button>';

        const primaryLink = '<a class="btn btn-ghost" href="exploreclubdashboard.html?id=' + encodeURIComponent(club.id) + '"><i class="fa fa-eye"></i> View</a>';

        return [
            '<article class="card" data-club-id="' + clubId + '">',
            '<div class="card-top">',
            '<span class="tag ' + categoryClass(category) + '">' + escapeHtml(category) + '</span>',
            '<span class="pill"><i class="fa fa-users"></i> <strong data-member-count>' + Number(club.member_count || 0) + '</strong> members</span>',
            '</div>',
            '<h3 class="card-title">' + escapeHtml(club.name) + '</h3>',
            '<p class="card-text">' + escapeHtml(club.description || "No description provided yet.") + '</p>',
            meta.length ? '<div class="card-meta">' + meta.join("") + '</div>' : '',
            '<div class="card-actions">',
            primaryLink,
            actionButton,
            '</div>',
            '</article>'
        ].join("");
    }

    function renderClubs(clubs) {
        const list = id("clubsList");
        if (!list) return;
        if (!clubs.length) {
            list.innerHTML = '<div class="card empty">No clubs match your search. Try a different keyword or category.' +
                '<br><button type="button" class="btn-ghost" data-action="reset-filters">Clear filters</button></div>';
            return;
        }
        list.innerHTML = clubs.map(clubCardTemplate).join("");
    }

    function updateResultsMeta(clubs) {
        const target = id("clubResultsCount");
        if (!target) return;
        const total = allClubs.length;
        const shown = clubs.length;
        target.textContent = shown === total
            ? "Showing all " + total + " approved clubs"
            : "Showing " + shown + " of " + total + " approved clubs";
    }

    function applyFilters() {
        const filtered = getFilteredClubs();
        renderClubs(filtered);
        updateResultsMeta(filtered);
    }

    function populateCategories() {
        const select = id("categoryFilter");
        if (!select) return;
        const categories = [];
        allClubs.forEach(function (club) {
            if (club.category && categories.indexOf(club.category) === -1) {
                categories.push(club.category);
            }
        });
        categories.sort(function (a, b) { return a.localeCompare(b); });
        select.innerHTML = '<option value="all">All categories</option>' + categories.map(function (category) {
            return '<option value="' + escapeHtml(category) + '">' + escapeHtml(category) + '</option>';
        }).join("");
        if (selectedCategory !== "all" && categories.indexOf(selectedCategory) === -1) {
            selectedCategory = "all";
        }
        select.value = selectedCategory;
    }
    async function loadClubs() {
        const list = id("clubsList");
        if (!list) return;
        list.innerHTML = 'Loading clubs...';
        try {
            currentUser = await ensureUser();
            const clubs = await getAcceptedClubs();
            allClubs = clubs.map(function (club) {
                return decorateMembership(club, currentUser);
            });
            populateCategories();
            renderSummary();
            applyFilters();
        } catch (error) {
            console.error("Could not load clubs:", error);
            list.innerHTML = 'Could not load clubs. Please try again.';
            setMessage(error.message || "Could not load clubs.", "error");
        }
    }
    async function handleJoin(button, clubId) {
        if (!button || button.disabled) return;
        const original = button.innerHTML;
        button.disabled = true;
        button.innerHTML = ' Joining...';
        try {
            const user = await ensureUser();
            if (!user) {
                window.location.href = "userlogin.html";
                return;
            }
            await joinClub(clubId);
            setMessage("You joined the club.", "success");
            await loadClubs();
        } catch (error) {
            console.error("Could not join club:", error);
            button.disabled = false;
            button.innerHTML = original;
            setMessage(error.message || "For some reason it did not work...CONTACT ADMIN OR DEVELOPERS", "error");
        }
    }
    async function handleLeave(button, clubId) {
        if (!button || button.disabled) return;
        const original = button.innerHTML;
        button.disabled = true;
        button.innerHTML = ' Leaving...';
        try {
            const user = await ensureUser();
            if (!user) {
                window.location.href = "userlogin.html";
                return;
            }
            await leaveClub(clubId);
            setMessage("You left the club.", "success");
            await loadClubs();
        } catch (error) {
            console.error("Could not leave club:", error);
            button.disabled = false;
            button.innerHTML = original;
            setMessage(error.message || "For some reason it did not work...CONTACT ADMIN OR DEVELOPERS", "error");
        }
    }
    function handleListClick(event) {
        const reset = event.target.closest('[data-action="reset-filters"]');
        if (reset) {
            const searchInput = id("clubSearch");
            const categoryFilter = id("categoryFilter");
            searchTerm = "";
            selectedCategory = "all";
            if (searchInput) searchInput.value = "";
            if (categoryFilter) categoryFilter.value = "all";
            applyFilters();
            return;
        }
        const button = event.target.closest('[data-action="join-club"], [data-action="leave-club"]');
        if (!button) return;
        event.preventDefault();
        const action = button.getAttribute("data-action");
        const clubId = button.getAttribute("data-club-id");
        if (action === "join-club") {
            handleJoin(button, clubId);
        } else if (action === "leave-club") {
            handleLeave(button, clubId);
        }
    }
    function init() {
        const searchInput = id("clubSearch");
        const categoryFilter = id("categoryFilter");
        const list = id("clubsList");
        if (!list) return;
        if (searchInput) {
            searchInput.addEventListener("input", function () {
                searchTerm = searchInput.value;
                applyFilters();
            });
        }
        if (categoryFilter) {
            categoryFilter.addEventListener("change", function () {
                selectedCategory = categoryFilter.value;
                applyFilters();
            });
        }
        list.addEventListener("click", handleListClick);
        window.addEventListener("pageshow", function (event) {
            if (event.persisted) loadClubs();
        });
        loadClubs();
    }
    document.addEventListener("DOMContentLoaded", init);
})();
