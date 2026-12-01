(function () {
    "use strict";

    const API_BASE = "https://kanjclubsapi.advaitnair.dev";
    const TOKEN_KEY = "clubs_jwt";
    const OPAQUE_URL = "https://cdn.jsdelivr.net/npm/@serenity-kit/opaque@1.1.0/+esm";

    let opaqueModule = null;

    const dynamicImport = new Function("url", "return import(url)");

    function loadOpaque() {
        if (!opaqueModule) {
            opaqueModule = dynamicImport(OPAQUE_URL);
        }
        return opaqueModule;
    }

    function decodeBase64(value) {
        const base64 = String(value).replace(/-/g, "+").replace(/_/g, "/");
        const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
        const binary = window.atob(padded);
        const bytes = new Uint8Array(binary.length);
        for (let index = 0; index < binary.length; index += 1) {
            bytes[index] = binary.charCodeAt(index);
        }
        return bytes;
    }

    function encodeBase64(values) {
        const bytes = Uint8Array.from(values || []);
        let binary = "";
        for (let index = 0; index < bytes.length; index += 1) {
            binary += String.fromCharCode(bytes[index]);
        }
        return window.btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    }

    function opaqueToBytes(value) {
        return Array.from(decodeBase64(value));
    }

    function bytesToOpaque(value) {
        return encodeBase64(value);
    }

    function getToken() {
        return window.localStorage.getItem(TOKEN_KEY);
    }

    function setToken(token) {
        window.localStorage.setItem(TOKEN_KEY, token);
    }

    function clearToken() {
        window.localStorage.removeItem(TOKEN_KEY);
    }

    function decodeToken(token) {
        const segment = token.split(".")[1];
        const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
        const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
        const binary = window.atob(padded);
        const bytes = new Uint8Array(binary.length);
        for (let index = 0; index < binary.length; index += 1) {
            bytes[index] = binary.charCodeAt(index);
        }
        return JSON.parse(new TextDecoder().decode(bytes));
    }

    function currentUser() {
        const token = getToken();
        if (!token) return null;
        try {
            const claims = decodeToken(token);
            if (!claims || !claims.exp || claims.exp * 1000 <= Date.now()) {
                clearToken();
                return null;
            }
            return {
                token: token,
                userId: claims.sub,
                role: claims.role,
                username: claims.username || "",
                expiresAt: claims.exp
            };
        } catch (error) {
            clearToken();
            return null;
        }
    }

    function isAdmin() {
        const user = currentUser();
        return !!user && user.role === "Admin";
    }

    async function readBody(response) {
        const text = await response.text();
        if (!text) return null;
        try {
            return JSON.parse(text);
        } catch (error) {
            return text;
        }
    }

    function errorMessage(data, status) {
        if (typeof data === "string" && data.trim()) return data.trim();
        if (data && typeof data.message === "string" && data.message) return data.message;
        return "Request failed with status " + status;
    }

    async function request(path, options) {
        const settings = options || {};
        const headers = Object.assign({}, settings.headers);
        const token = getToken();
        if (settings.auth !== false && token) {
            headers.Authorization = "Bearer " + token;
        }
        let body = settings.body;
        if (body !== undefined && body !== null) {
            if (typeof body !== "string") body = JSON.stringify(body);
            headers["Content-Type"] = "application/json";
        }
        const response = await fetch(API_BASE + path, {
            method: settings.method || "GET",
            headers: headers,
            body: body
        });
        const data = await readBody(response);
        if (!response.ok) {
            const error = new Error(errorMessage(data, response.status));
            error.status = response.status;
            throw error;
        }
        return data;
    }

    async function login(identifier, password) {
        const opaque = await loadOpaque();
        await opaque.ready;
        const started = opaque.client.startLogin({ password: password });
        const start = await request("/auth/login/start", {
            method: "POST",
            auth: false,
            body: {
                identifier: identifier,
                ke1_bytes: opaqueToBytes(started.startLoginRequest)
            }
        });
        const finished = opaque.client.finishLogin({
            clientLoginState: started.clientLoginState,
            loginResponse: bytesToOpaque(start.ke2_bytes),
            password: password
        });
        if (!finished) throw new Error("Invalid identifier or password");
        const result = await request("/auth/login/finish", {
            method: "POST",
            auth: false,
            body: {
                login_id: start.login_id,
                ke3_bytes: opaqueToBytes(finished.finishLoginRequest)
            }
        });
        setToken(result.jwt);
        return currentUser();
    }

    async function signup(details) {
        const opaque = await loadOpaque();
        await opaque.ready;
        const started = opaque.client.startRegistration({ password: details.password });
        const start = await request("/api/signup/start", {
            method: "POST",
            auth: false,
            body: {
                username: details.username,
                request_bytes: opaqueToBytes(started.registrationRequest)
            }
        });
        const finished = opaque.client.finishRegistration({
            clientRegistrationState: started.clientRegistrationState,
            registrationResponse: bytesToOpaque(start.response_bytes),
            password: details.password
        });
        const result = await request("/api/signup/finish", {
            method: "POST",
            auth: false,
            body: {
                display_name: details.displayName || details.username,
                username: details.username,
                email: details.email,
                upload_bytes: opaqueToBytes(finished.registrationRecord)
            }
        });
        setToken(result.jwt);
        return currentUser();
    }

    function listPublicClubs() {
        return request("/api/clubs/public", { auth: false }).then(function (clubs) {
            return Array.isArray(clubs) ? clubs : [];
        });
    }

    function listPendingClubs() {
        return request("/api/clubs/pending").then(function (data) {
            return (data && data.clubs) || [];
        });
    }

    function createClub(name, about) {
        return request("/api/clubs/create", {
            method: "POST",
            body: { name: name, about: about }
        });
    }

    function approveClub(clubId) {
        return request("/api/clubs/approve", {
            method: "POST",
            body: { club_id: clubId }
        });
    }

    function denyClub(clubId) {
        return request("/api/clubs/deny", {
            method: "POST",
            body: { club_id: clubId }
        });
    }

    function post(path, body) {
        return request(path, { method: "POST", body: body || {} });
    }

    function myClubs() {
        return request("/api/clubs/mine").then(function (data) {
            return (data && data.clubs) || [];
        });
    }

    function joinClub(clubId) {
        return post("/api/clubs/join", { club_id: clubId });
    }

    function leaveClub(clubId) {
        return post("/api/clubs/leave", { club_id: clubId });
    }

    function clubMembers(clubId) {
        return post("/api/clubs/members", { club_id: clubId }).then(function (data) {
            return (data && data.members) || [];
        });
    }

    function removeMember(clubId, userId) {
        return post("/api/clubs/members/remove", { club_id: clubId, user_id: userId });
    }

    function promoteMember(clubId, userId) {
        return post("/api/clubs/members/promote", { club_id: clubId, user_id: userId });
    }

    function setClubDetails(clubId, details) {
        return post("/api/clubs/details", Object.assign({ club_id: clubId }, details));
    }

    function deleteAnnouncement(clubId, announcementId) {
        return post("/api/clubs/announcements/delete", { club_id: clubId, announcement_id: announcementId });
    }

    function clearMyApplications() {
        return post("/api/clubs/applications/clear");
    }

    function clearPendingClubs() {
        return post("/api/clubs/pending/clear");
    }

    function getUsername() {
        return request("/api/username");
    }

    function openClubSocket(clubId) {
        if (typeof window.io !== "function") {
            throw new Error("Chat library failed to load");
        }
        return window.io(API_BASE + "/clubs", {
            auth: { token: getToken(), club_id: Number(clubId) }
        });
    }

    function logout() {
        clearToken();
    }

    window.clubsApi = {
        baseUrl: API_BASE,
        getToken: getToken,
        currentUser: currentUser,
        isAdmin: isAdmin,
        request: request,
        login: login,
        signup: signup,
        listPublicClubs: listPublicClubs,
        listPendingClubs: listPendingClubs,
        createClub: createClub,
        approveClub: approveClub,
        denyClub: denyClub,
        myClubs: myClubs,
        joinClub: joinClub,
        leaveClub: leaveClub,
        clubMembers: clubMembers,
        removeMember: removeMember,
        promoteMember: promoteMember,
        setClubDetails: setClubDetails,
        deleteAnnouncement: deleteAnnouncement,
        clearMyApplications: clearMyApplications,
        clearPendingClubs: clearPendingClubs,
        getUsername: getUsername,
        openClubSocket: openClubSocket,
        logout: logout
    };
})();
