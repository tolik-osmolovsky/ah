async function onAuthSuccess(data) {
    localStorage.setItem('token', data.token);
    currentUser = normalizeUser(data.user);
    updateNavForUser();
    closeModal(loginModal);
    closeModal(registerModal);
    document.getElementById('loginForm')?.reset();
    document.getElementById('registerForm')?.reset();
    document.getElementById('loginError').style.display = 'none';
    document.getElementById('registerError').style.display = 'none';
    showPage('home');
    await initRoleDashboard();
    toast(`Добро пожаловать, ${currentUser.fullName}! 🎉`, 'success');
}

function showFormError(errorDiv, text) {
    errorDiv.textContent = text;
    errorDiv.style.display = 'block';
}

// ========== ВХОД ==========
document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const errorDiv = document.getElementById('loginError');

    errorDiv.style.display = 'none';

    try {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
        });

        const data = await response.json().catch(() => ({}));

        if (response.ok) {
            await onAuthSuccess(data);
        } else {
            showFormError(
                errorDiv,
                data.error || data.errors?.[0]?.message || 'Ошибка входа'
            );
        }
    } catch (error) {
        showFormError(errorDiv, 'Ошибка соединения с сервером');
    }
});

// ========== РЕГИСТРАЦИЯ ==========
document.getElementById('registerForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const fullName = document.getElementById('registerName').value.trim();
    const email = document.getElementById('registerEmail').value.trim();
    const phone = document.getElementById('registerPhone').value.trim();
    const password = document.getElementById('registerPassword').value;
    const role = document.getElementById('registerRole').value;
    const errorDiv = document.getElementById('registerError');

    errorDiv.style.display = 'none';

    if (password.length < 6) {
        showFormError(errorDiv, 'Пароль должен быть минимум 6 символов');
        return;
    }

    try {
        const response = await fetch(`${API_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fullName, email, phone: phone || undefined, password, role }),
        });

        const data = await response.json().catch(() => ({}));

        if (response.ok) {
            await onAuthSuccess(data);
        } else {
            showFormError(
                errorDiv,
                data.error || data.errors?.[0]?.message || 'Ошибка регистрации'
            );
        }
    } catch (error) {
        showFormError(errorDiv, 'Ошибка соединения с сервером');
    }
});
