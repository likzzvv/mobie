/* Клиент API Mobie (ПР 3).
   Один источник правды для запросов к серверу: адрес, токен, обработка ошибок. */

const API_ROOT = "/api";
const API_TOKEN_KEY = "mobie-token";

const apiToken = () => {
  try {
    return localStorage.getItem(API_TOKEN_KEY) || "";
  } catch {
    return "";
  }
};

const apiSetToken = token => {
  try {
    if (token) localStorage.setItem(API_TOKEN_KEY, token);
    else localStorage.removeItem(API_TOKEN_KEY);
  } catch {
    /* localStorage может быть недоступен — тогда работаем без сохранения токена */
  }
};

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** Выполняет запрос к API и возвращает JSON либо бросает ApiError. */
async function apiRequest(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  const token = apiToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_ROOT}${path}`, { ...options, headers });
  } catch {
    throw new ApiError("Сервер недоступен. Проверьте подключение.", 0);
  }

  if (response.status === 204) return null;

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    let detail = payload && payload.detail;
    if (Array.isArray(detail)) detail = detail.map(item => item.msg).join("; ");
    throw new ApiError(detail || `Ошибка запроса (${response.status})`, response.status);
  }
  return payload;
}

const api = {
  movies: () => apiRequest("/movies"),
  movie: id => apiRequest(`/movies/${encodeURIComponent(id)}`),
  register: (username, email, password) =>
    apiRequest("/register", { method: "POST", body: JSON.stringify({ username, email, password }) }),
  login: (username, password) =>
    apiRequest("/login", { method: "POST", body: JSON.stringify({ username, password }) }),
  me: () => apiRequest("/me"),
  watchlist: () => apiRequest("/watchlist"),
  addToWatchlist: id => apiRequest(`/watchlist/${encodeURIComponent(id)}`, { method: "POST" }),
  removeFromWatchlist: id => apiRequest(`/watchlist/${encodeURIComponent(id)}`, { method: "DELETE" }),
  clearWatchlist: () => apiRequest("/watchlist", { method: "DELETE" }),
  token: apiToken,
  setToken: apiSetToken,
};

window.MobieApi = { api, ApiError };
