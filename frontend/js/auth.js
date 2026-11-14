document.addEventListener("DOMContentLoaded", () =>{
    //Elementi button e form
    let elemButtonLogin = document.getElementById("tab-login");
    let elemButtonRegister = document.getElementById("tab-register");
    let elemFormLogin = document.getElementById("form-login");
    let elemFormRegister = document.getElementById("form-register");
    const togglePasswordButtons = document.querySelectorAll('.toggle-password');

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

    //Password requirements
    let elemRequirementLenght = document.getElementById("lenght-req");
    let elemRequirementMinusc = document.getElementById("minusc-req");
    let elemRequirementMaiusc = document.getElementById("maiusc-req");
    let elemRequirementDigit = document.getElementById("digit-req");
    let elemRequirementSpecialChar = document.getElementById("specialchar-req");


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
        showRegister();
    }

    elemFormLogin.addEventListener('submit', function(event){
        event.preventDefault();
        let loginEmail = elemLoginEmail.value;
        let loginPassword = elemLoginPassword.value;
        console.log("Login request. Email:" + loginEmail + ". Password: " + loginPassword);
    })

    togglePasswordButtons.forEach(button => {
        button.addEventListener('click', function() {
            const passwordInput = this.previousElementSibling;

            if (passwordInput.type === 'password') {
                passwordInput.type = 'text';
                this.textContent = '🙈'; 
            } else {
                passwordInput.type = 'password';
                this.textContent = '👁️';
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
