const AUTH_BASE_URL = "http://localhost:8000/api/auth"

const eye_svg = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M15.0007 12C15.0007 13.6569 13.6576 15 12.0007 15C10.3439 15 9.00073 13.6569 9.00073 12C9.00073 10.3431 10.3439 9 12.0007 9C13.6576 9 15.0007 10.3431 15.0007 12Z" stroke="#000000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M12.0012 5C7.52354 5 3.73326 7.94288 2.45898 12C3.73324 16.0571 7.52354 19 12.0012 19C16.4788 19 20.2691 16.0571 21.5434 12C20.2691 7.94291 16.4788 5 12.0012 5Z" stroke="#000000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;

const eye_off_svg = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 4L20 20" stroke="#000000" stroke-width="2" stroke-linecap="round"/>
    <path fill-rule="evenodd" clip-rule="evenodd" d="M6.22308 5.63732C4.19212 6.89322 2.60069 8.79137 1.73175 11.0474C1.49567 11.6604 1.49567 12.3396 1.73175 12.9526C3.31889 17.0733 7.31641 20 12 20C14.422 20 16.6606 19.2173 18.4773 17.8915L17.042 16.4562C15.6033 17.4309 13.8678 18 12 18C8.17084 18 4.89784 15.6083 3.5981 12.2337C3.54022 12.0835 3.54022 11.9165 3.5981 11.7663C4.36731 9.76914 5.82766 8.11625 7.6854 7.09964L6.22308 5.63732ZM9.47955 8.89379C8.5768 9.6272 7.99997 10.7462 7.99997 12C7.99997 14.2091 9.79083 16 12 16C13.2537 16 14.3728 15.4232 15.1062 14.5204L13.6766 13.0908C13.3197 13.6382 12.7021 14 12 14C10.8954 14 9.99997 13.1046 9.99997 12C9.99997 11.2979 10.3618 10.6802 10.9091 10.3234L9.47955 8.89379ZM15.9627 12.5485L11.4515 8.03729C11.6308 8.0127 11.8139 8 12 8C14.2091 8 16 9.79086 16 12C16 12.1861 15.9873 12.3692 15.9627 12.5485ZM18.5678 15.1536C19.3538 14.3151 19.9812 13.3259 20.4018 12.2337C20.4597 12.0835 20.4597 11.9165 20.4018 11.7663C19.1021 8.39172 15.8291 6 12 6C11.2082 6 10.4402 6.10226 9.70851 6.29433L8.11855 4.70437C9.32541 4.24913 10.6335 4 12 4C16.6835 4 20.681 6.92668 22.2682 11.0474C22.5043 11.6604 22.5043 12.3396 22.2682 12.9526C21.7464 14.3074 20.964 15.5331 19.9824 16.5682L18.5678 15.1536Z" fill="#000000"/>
    </svg>`;

const redirect_possible_destination = [
    "index.html",
    "favorites.html",
    "dashboard.html"
];

const default_redirect = "dashboard.html";

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function saveAuthSession(authData){
    localStorage.setItem("token", authData.access_token);
    localStorage.setItem("user", JSON.stringify(authData.user))
}

async function loginUser(email, password){
    const url = `${AUTH_BASE_URL}/login`

    const requestBody = {
        email: email,
        password: password
    }

    const response = await fetch(
        url, 
        { 
            method: "POST", 
            headers: { "Content-Type": "application/json" }, 
            body: JSON.stringify(requestBody) 
        }
    );

    const data = await response.json().catch(() => ({}));

    const detail = typeof data.detail === "string" ? data.detail : "Dati non validi";

    if (!response.ok) {
        throw new Error(detail || `Errore HTTP ${response.status}`);
    }

    return data;
}

async function registerUser(name, surname, date_of_birth, email, password, nickname){
    const url = `${AUTH_BASE_URL}/register`;

    nickname = nickname.trim() || null;

    const requestBody = {
        name: name,
        surname: surname,
        date_of_birth: date_of_birth,
        email: email,
        password: password,
        nickname: nickname
    };

    const response = await fetch(
        url, 
        { 
            method: "POST", 
            headers: { "Content-Type": "application/json" }, 
            body: JSON.stringify(requestBody) 
        }
    );

    const data = await response.json().catch(() => ({}));

    if(!response.ok){
        throw new Error(data.detail || `Errore HTTP ${response.status}`);
    }

    return data;
}

function showLoginError(message, errorMessageContainer){
    errorMessageContainer.textContent = message;
}

function showRegisterError(message, errorMessageContainer){
    errorMessageContainer.textContent = message;
}

function showRegisterSuccess(message, successMessageContainer){
    successMessageContainer.textContent = message;
}

document.addEventListener("DOMContentLoaded", () =>{
    //Elementi button e form
    let elemButtonLogin = document.getElementById("tab-login");
    let elemButtonRegister = document.getElementById("tab-register");
    let elemFormLogin = document.getElementById("form-login");
    let elemFormRegister = document.getElementById("form-register");
    let elemBtnSubmitLogin = document.getElementById("btn-login-submit");
    let elemBtnSubmitRegister = document.getElementById("btn-register-submit");
    const togglePasswordButtons = document.querySelectorAll('.toggle-password');
    let elemTogglePasswordLoginButton = document.getElementById("toggle-login-pwd");
    let elemTogglePasswordRegisterButton = document.getElementById("toggle-reg-pwd");

    //Elementi campi login
    let elemLoginEmail = document.getElementById("login-email");
    let elemLoginPassword = document.getElementById("login-password");
    let elemLoginError = document.getElementById("login-error");

    //Elementi campi register
    let elemRegisterName = document.getElementById("reg-name");
    let elemRegisterSurname = document.getElementById("reg-surname");
    let elemRegisterBirthdate = document.getElementById("reg-birthdate");
    let elemRegisterEmail = document.getElementById("reg-email");
    let elemRegisterPassword = document.getElementById("reg-password");
    let elemRegisterNickname = document.getElementById("reg-nickname");
    let elemRegisterError = document.getElementById("register-error");
    let elemRegisterSuccess = document.getElementById("register-success");

    //Password requirements
    let elemRequirementLenght = document.getElementById("lenght-req");
    let elemRequirementMinusc = document.getElementById("minusc-req");
    let elemRequirementMaiusc = document.getElementById("maiusc-req");
    let elemRequirementDigit = document.getElementById("digit-req");
    let elemRequirementSpecialChar = document.getElementById("specialchar-req");

    //Comuni 
    let elemPasswordInput = document.getElementsByClassName("input-password");
    const urlParams = new URLSearchParams(window.location.search);
    let redirectDestination = urlParams.get("redirect");

    if (!redirect_possible_destination.includes(redirectDestination)) {
        redirectDestination = default_redirect;
    }

    if (isLoggedIn()) {
        window.location.replace(redirectDestination);
        return;
    }

    function showLogin() {
        elemFormLogin.reset();
        elemButtonLogin.classList.add('active');
        elemButtonRegister.classList.remove('active');

        elemFormRegister.classList.remove('active-form');
        elemFormRegister.classList.add('hidden-form');

        elemFormLogin.classList.remove('hidden-form');
        elemFormLogin.classList.add('active-form');
    }

    function showRegister() {
        elemFormRegister.reset();
        elemRegisterSuccess.textContent = "";
        elemRegisterError.textContent = "";

        elemButtonRegister.classList.add('active');
        elemButtonLogin.classList.remove('active');

        elemFormLogin.classList.remove('active-form');
        elemFormLogin.classList.add('hidden-form');

        elemFormRegister.classList.remove('hidden-form');
        elemFormRegister.classList.add('active-form');
    }

    elemButtonLogin.addEventListener('click',showLogin);
    elemButtonRegister.addEventListener('click',showRegister);

    if (urlParams.get('mode') === 'register') {
        showRegister();
    }

    elemFormLogin.addEventListener("submit", async (event) => {
        event.preventDefault();
        elemLoginError.textContent = "";

        const email = elemLoginEmail.value.trim();
        const password = elemLoginPassword.value;

        elemBtnSubmitLogin.disabled = true; 

        try {
            const data = await loginUser(email, password);
            saveAuthSession(data);
            window.location.replace(redirectDestination);
        } catch (error) {
            showLoginError(error.message, elemLoginError);
        } finally {
            elemBtnSubmitLogin.disabled = false;
        }
    });

    togglePasswordButtons.forEach(button => {
        button.addEventListener('click', function() {
            const passwordInput = this.previousElementSibling;

            if (passwordInput.type === 'password') {
                passwordInput.type = 'text';
                this.innerHTML = eye_off_svg; 
            } else {
                passwordInput.type = 'password';
                this.innerHTML = eye_svg;
            }
        });
    });

    elemRegisterPassword.addEventListener('input',() => {
        let regPassword = elemRegisterPassword.value; 

        if (regPassword.length < 8 || regPassword.length > 16) {
            elemRequirementLenght.classList.remove('req-met');
            elemRequirementLenght.classList.add('req-unmet');
        } else if (regPassword.length >= 8 && regPassword.length <= 16) {
            elemRequirementLenght.classList.remove('req-unmet');
            elemRequirementLenght.classList.add('req-met');
        }

        let containsMinusc = false;
        let containsMaiusc = false;
        let containsDigit = false;
        
        const specialSymbols = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?~`₹]/;
        let containsSpecialChar = specialSymbols.test(regPassword);

        for(let i = 0; i < regPassword.length; i++){
            if(regPassword[i] >= 'a' && regPassword[i] <= 'z'){
                containsMinusc = true;
            }

            if(regPassword[i] >= 'A' && regPassword[i] <= 'Z'){
                containsMaiusc = true;
            }

            if(regPassword[i] >= '0' && regPassword[i] <= '9'){
                containsDigit = true;
            }
        }

        if(containsMinusc){
            elemRequirementMinusc.classList.remove('req-unmet');
            elemRequirementMinusc.classList.add('req-met');
        }else{
            elemRequirementMinusc.classList.add('req-unmet');
            elemRequirementMinusc.classList.remove('req-met');
        }

        if(containsMaiusc){
            elemRequirementMaiusc.classList.remove('req-unmet');
            elemRequirementMaiusc.classList.add('req-met');
        }else{
            elemRequirementMaiusc.classList.add('req-unmet');
            elemRequirementMaiusc.classList.remove('req-met');
        }

        if(containsDigit){
            elemRequirementDigit.classList.remove('req-unmet');
            elemRequirementDigit.classList.add('req-met');
        }else{
            elemRequirementDigit.classList.add('req-unmet');
            elemRequirementDigit.classList.remove('req-met');
        }

        if(containsSpecialChar){
            elemRequirementSpecialChar.classList.remove('req-unmet');
            elemRequirementSpecialChar.classList.add('req-met');
        }else{
            elemRequirementSpecialChar.classList.add('req-unmet');
            elemRequirementSpecialChar.classList.remove('req-met');
        }
    });



    elemFormRegister.addEventListener('submit', async function(event){
        event.preventDefault();

        elemRegisterSuccess.textContent = "";
        elemRegisterError.textContent = "";

        let regName = elemRegisterName.value; 
        let regSurname = elemRegisterSurname.value;
        let regBirthDate = elemRegisterBirthdate.value;
        let regEmail = elemRegisterEmail.value;
        let regPassword = elemRegisterPassword.value;
        let regNickname = elemRegisterNickname.value;

        elemBtnSubmitRegister.disabled = true;

        try {
            const data = await registerUser(regName, regSurname, regBirthDate, regEmail, regPassword, regNickname);

            let message = `Registrazione effettuata con successo ${data.name}`;
            showRegisterSuccess(message, elemRegisterSuccess);

            await sleep(1000);

            showLogin();
        } catch (error) {
            showRegisterError(error.message, elemRegisterError);
        } finally {
            elemBtnSubmitRegister.disabled = false;
        }
    });
});
