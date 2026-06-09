const { post } = require('./api');

async function loginAsAdmin() {
  if (process.env.ADMIN_TOKEN) {
    console.log('Using ADMIN_TOKEN override for scenario runner');
    return process.env.ADMIN_TOKEN;
  }

  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be set when ADMIN_TOKEN is not provided');
  }

  const auth = await login(email, password);
  console.log('Admin login succeeded');
  return auth.accessToken;
}

async function login(email, password) {
  if (!email || !password) {
    throw new Error('Email and password are required for login');
  }

  return post('/api/v1/auth/login', { email, password });
}

async function registerUser({ email, password, firstName, lastName, phone, role = 'COURIER' }) {
  if (!email || !password || !firstName || !lastName) {
    throw new Error('email, password, firstName, and lastName are required for registration');
  }

  return post('/api/v1/auth/register', {
    email,
    password,
    firstName,
    lastName,
    phone,
    role,
  });
}

module.exports = {
  loginAsAdmin,
  login,
  registerUser,
};
