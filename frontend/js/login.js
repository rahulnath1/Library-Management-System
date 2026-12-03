(function () {
  'use strict';

  const form = document.getElementById('login-form');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const passwordToggle = document.getElementById('password-toggle');
  const submitButton = document.getElementById('submit-button');
  const message = document.getElementById('form-message');

  function showMessage(text, kind) {
    message.textContent = text;
    message.dataset.kind = kind || 'error';
    message.hidden = false;
  }

  function clearMessage() {
    message.textContent = '';
    message.hidden = true;
    delete message.dataset.kind;
  }

  function setLoading(isLoading) {
    submitButton.disabled = isLoading;
    submitButton.classList.toggle('is-loading', isLoading);
    submitButton.setAttribute('aria-busy', String(isLoading));
    submitButton.querySelector('.button-label').textContent = isLoading
      ? 'Signing in…'
      : 'Sign in';
  }

  passwordToggle.addEventListener('click', function () {
    const shouldShowPassword = passwordInput.type === 'password';
    passwordInput.type = shouldShowPassword ? 'text' : 'password';
    passwordToggle.textContent = shouldShowPassword ? 'Hide' : 'Show';
    passwordToggle.setAttribute('aria-label', shouldShowPassword ? 'Hide password' : 'Show password');
    passwordToggle.setAttribute('aria-pressed', String(shouldShowPassword));
    passwordInput.focus();
  });

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    clearMessage();

    if (!form.reportValidity()) {
      return;
    }

    const email = emailInput.value.trim();
    const password = passwordInput.value;
    setLoading(true);

    try {
      const result = await window.LibraryAuth.login(email, password);
      window.LibraryAuth.redirectToDashboard(result.user.role);
    } catch (error) {
      const displayMessage = error.status === 401
        ? 'Email or password is incorrect, or this account is inactive.'
        : error.message || 'Unable to sign in. Please try again.';
      showMessage(displayMessage);
      if (error.status === 401) {
        passwordInput.value = '';
        passwordInput.focus();
      }
    } finally {
      setLoading(false);
    }
  });

  if (window.LibraryAuth.getToken()) {
    setLoading(true);
    showMessage('Checking your existing session…', 'info');

    window.LibraryAuth.getCurrentUser()
      .then(function (user) {
        window.LibraryAuth.redirectToDashboard(user.role);
      })
      .catch(function (error) {
        if (error.status !== 401) {
          showMessage(error.message || 'Unable to verify your session.');
        }
      })
      .finally(function () {
        setLoading(false);
      });
  }
})();
