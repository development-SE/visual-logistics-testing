const axios = require('axios');

const API_BASE_URL = (process.env.API_BASE_URL || 'http://localhost:8080').replace(/\/+$/, '');

function buildUrl(path) {
  if (!path) {
    throw new Error('API path is required');
  }
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  if (path.startsWith('/')) {
    return `${API_BASE_URL}${path}`;
  }
  return `${API_BASE_URL}/${path}`;
}

function authHeader(token) {
  if (!token) return {};
  return { Authorization: `Bearer ${token}` };
}

function formatHttpError(error) {
  const response = error?.response;
  if (!response) {
    return error.message || 'Unknown network error';
  }

  const status = response.status;
  const data = response.data;
  const message = data?.message || data?.error || data?.errorCode || JSON.stringify(data);
  return `HTTP ${status}: ${message}`;
}

function unwrapResponse(response) {
  if (!response || typeof response !== 'object') {
    throw new Error('Empty response from API');
  }

  const payload = response.data;
  if (payload == null) {
    throw new Error('API response missing data');
  }

  if (typeof payload.success === 'boolean') {
    if (!payload.success) {
      const message = payload.message || payload.errorCode || JSON.stringify(payload);
      throw new Error(`API error: ${message}`);
    }
    return payload.data;
  }

  return payload;
}

async function request(method, path, body = null, token = null, config = {}) {
  const url = buildUrl(path);
  const headers = { ...authHeader(token), ...(config.headers || {}) };
  try {
    const response = await axios({
      method,
      url,
      data: body,
      headers,
      ...config,
    });
    return unwrapResponse(response);
  } catch (error) {
    throw new Error(formatHttpError(error));
  }
}

async function get(path, token = null, config = {}) {
  return request('get', path, null, token, config);
}

async function post(path, body = null, token = null, config = {}) {
  return request('post', path, body, token, config);
}

async function put(path, body, token = null, config = {}) {
  return request('put', path, body, token, config);
}

async function patch(path, body, token = null, config = {}) {
  return request('patch', path, body, token, config);
}

async function del(path, token = null, config = {}) {
  return request('delete', path, null, token, config);
}

module.exports = {
  post,
  get,
  put,
  patch,
  delete: del,
  buildUrl,
};
