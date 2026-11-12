document.addEventListener("DOMContentLoaded", () =>{
    let elemButtonLogin = document.getElementById("tab-login");
    let elemButtonRegister = document.getElementById("tab-register");
    let elemFormLogin = document.getElementById("form-login");
    let elemFormRegister = document.getElementById("form-register");

    //Elementi campi login
    let elemLoginEmail = document.getElementById("login-email");
    let elemLoginPassword = document.getElementById("login-password");

    //Elementi campi register
    let elemRegisterName = document.getElementById("reg-name");
    let elemRegisterSurname = document.getElementById("reg-surname");
    let elemRegisterBirthdate = document.getElementById("reg-birthdate");
    let elemRegisterEmail = document.getElementById("reg-email");
    let elemRegisterPassword = document.getElementById("reg-password");
    let elemRegisterNickname = document.getElementById("reg-nickname")

    function showLogin() {
        elemButtonLogin.classList.add('active');
        elemButtonRegister.classList.remove('active');

        elemFormRegister.classList.remove('active-form');
        elemFormRegister.classList.add('hidden-form');

        elemFormLogin.classList.remove('hidden-form');
        elemFormLogin.classList.add('active-form');
    }

    function showRegister() {
        elemButtonRegister.classList.add('active');
        elemButtonLogin.classList.remove('active');

        elemFormLogin.classList.remove('active-form');
        elemFormLogin.classList.add('hidden-form');

        elemFormRegister.classList.remove('hidden-form');
        elemFormRegister.classList.add('active-form');
    }

    elemButtonLogin.addEventListener('click',showLogin);
    elemButtonRegister.addEventListener('click',showRegister);

    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('mode') === 'register') {
        showRegister(); // Apre subito la scheda di registrazione
    }

    elemFormLogin.addEventListener('submit', function(event){
        event.preventDefault();
        let loginEmail = elemLoginEmail.value;
        let loginPassword = elemLoginPassword.value;
        console.log("Login request. Email:" + loginEmail + ". Password: " + loginPassword);
    })

    elemFormRegister.addEventListener('submit',function(event){
        event.preventDefault();
        let regName = elemRegisterName.value; 
        let regSurname = elemRegisterSurname.value;
        let regBirthDate = elemRegisterBirthdate.value;
        let regEmail = elemRegisterEmail.value;
        let regPassword = elemRegisterPassword.value;
        let regNickname = elemRegisterNickname.value;

        console.log("Registration request. Name:" + regName + ". Surname:" + regSurname + ". Birthdate:" + regBirthDate + ". Email:" + regEmail + ". Password:" + regPassword + ". Nickname:" + regNickname);
    });
});
