(function () {
  'use strict';

  const API_BASE_URL = 'http://localhost:3000/api';
  const TOKEN_KEY = 'libraryManagement.token';
  const USER_KEY = 'libraryManagement.user';
  const APP_BASE_URL = new URL('../', document.currentScript.src);
  const LOGIN_URL = new URL('index.html', APP_BASE_URL);
  const DASHBOARD_URLS = Object.freeze({
    admin: new URL('dashboards/admin/index.html', APP_BASE_URL),
    librarian: new URL('dashboards/librarian/index.html', APP_BASE_URL),
    member: new URL('dashboards/member/index.html', APP_BASE_URL)
  });

  class AuthError extends Error {
    constructor(message, status) {
      super(message);
      this.name = 'AuthError';
      this.status = status;
    }
  }

  function getToken() {
    return sessionStorage.getItem(TOKEN_KEY);
  }

  function getUser() {
    const storedUser = sessionStorage.getItem(USER_KEY);
    if (!storedUser) {
      return null;
    }

    try {
      const user = JSON.parse(storedUser);
      if (!user || typeof user !== 'object' || !DASHBOARD_URLS[user.role]) {
        clearSession();
        return null;
      }
      return user;
    } catch (error) {
      clearSession();
      return null;
    }
  }

  function normalizeUser(user) {
    if (!user || typeof user !== 'object' || !DASHBOARD_URLS[user.role]) {
      throw new AuthError('This account has an unsupported role.', 403);
    }

    return {
      user_id: user.user_id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      member_type: user.member_type || null
    };
  }

  function saveSession(token, user) {
    if (typeof token !== 'string' || token.length === 0) {
      throw new AuthError('The server did not return a valid sign-in session.', 500);
    }

    const safeUser = normalizeUser(user);
    sessionStorage.setItem(TOKEN_KEY, token);
    sessionStorage.setItem(USER_KEY, JSON.stringify(safeUser));
    return safeUser;
  }

  function clearSession() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  }

  function redirectToLogin() {
    if (window.location.href !== LOGIN_URL.href) {
      window.location.replace(LOGIN_URL.href);
    }
  }

  function getDashboardUrl(role) {
    const destination = DASHBOARD_URLS[role];
    if (!destination) {
      clearSession();
      throw new AuthError('This account has an unsupported role.', 403);
    }

    return destination.href;
  }

  function redirectToDashboard(role) {
    window.location.assign(getDashboardUrl(role));
  }

  async function apiRequest(path, options) {
    const requestOptions = options || {};
    const requiresAuth = requestOptions.requiresAuth !== false;
    const headers = {
      Accept: 'application/json'
    };

    if (requestOptions.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (requiresAuth) {
      const token = getToken();
      if (!token) {
        clearSession();
        redirectToLogin();
        throw new AuthError('Please sign in to continue.', 401);
      }
      headers.Authorization = `Bearer ${token}`;
    }

    let response;
    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        method: requestOptions.method || 'GET',
        headers,
        body: requestOptions.body === undefined
          ? undefined
          : JSON.stringify(requestOptions.body)
      });
    } catch (error) {
      throw new AuthError('Unable to connect to the server. Check that the backend is running.', 0);
    }

    let responseBody;
    try {
      responseBody = await response.json();
    } catch (error) {
      throw new AuthError('The server returned an unreadable response. Please try again.', response.status);
    }

    if (response.status === 401 && requiresAuth) {
      clearSession();
      redirectToLogin();
      throw new AuthError('Your session has expired. Please sign in again.', 401);
    }

    if (!response.ok) {
      const message = typeof responseBody.message === 'string'
        ? responseBody.message
        : 'The request could not be completed.';
      throw new AuthError(message, response.status);
    }

    return responseBody;
  }

  async function login(email, password) {
    const response = await apiRequest('/auth/login', {
      method: 'POST',
      requiresAuth: false,
      body: { email, password }
    });

    const user = saveSession(response.token, response.user);
    return { user };
  }

  async function getCurrentUser() {
    const response = await apiRequest('/auth/me');
    const user = normalizeUser(response.user);
    const token = getToken();

    if (!token) {
      redirectToLogin();
      throw new AuthError('Please sign in to continue.', 401);
    }

    sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    return user;
  }

  function logout() {
    clearSession();
    redirectToLogin();
  }

  window.LibraryAuth = Object.freeze({
    apiRequest,
    clearSession,
    getCurrentUser,
    getDashboardUrl,
    getToken,
    getUser,
    login,
    logout,
    redirectToDashboard
  });
})();
