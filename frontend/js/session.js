function decodeJwtPayload(token) {
    try {
        const payloadPart = token.split(".")[1];
        if (!payloadPart) return null;

        const base64 = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
        return JSON.parse(atob(base64));
    } catch {
        return null;
    }
}

function isLoggedIn(){
    const token = localStorage.getItem("token");
    if(!token){
        return false;
    }

    const payload = decodeJwtPayload(token);

    if(!payload || !payload.exp){
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        return false;
    }

    const isExpired = Date.now() >= payload.exp * 1000;

    if(isExpired){
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        return false;
    }

    return true;
}

function logout(){
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.replace("index.html");
}

function renderNavbarAuth() {
    const navAuth = document.querySelector(".nav-auth");
    if (!navAuth) return;

    if (isLoggedIn()) {
        const nickname = JSON.parse(localStorage.getItem("user") || "null")?.nickname;
        navAuth.innerHTML = `
            ${nickname ? `<span class="nav-nickname">${nickname}</span>` : ""}
            <button type="button" id="btn-logout" class="btn btn-outline">Esci</button>
        `;
        document.getElementById("btn-logout").addEventListener("click", logout);
    } else {
        const isHome = window.location.pathname.endsWith("index.html") || window.location.pathname.endsWith("/");
        navAuth.innerHTML = `
            <a href="auth.html" class="btn btn-outline">Accedi</a>
            ${isHome ? '<a href="auth.html?mode=register" class="btn btn-primary">Registrati</a>' : ""}
        `;
    }
}

function requireAuth(redirectBack = "dashboard.html") {
    if (!isLoggedIn()) {
        window.location.replace(`auth.html?redirect=${encodeURIComponent(redirectBack)}`);
        return false;
    }
    return true;
}

document.addEventListener("DOMContentLoaded", renderNavbarAuth);