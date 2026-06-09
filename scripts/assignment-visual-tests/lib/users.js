const { registerUser, login } = require('./auth');

async function registerCourier({ email, password, firstName, lastName, phone }) {
  const registerResponse = await registerUser({
    email,
    password,
    firstName,
    lastName,
    phone,
    role: 'COURIER',
  });

  if (!registerResponse?.userId) {
    throw new Error(`Courier registration failed: ${JSON.stringify(registerResponse)}`);
  }

  let authResponse;
  try {
    authResponse = await login(email, password);
  } catch (error) {
    throw new Error(
      `Courier registration succeeded for ${email}, but login is still blocked. ` +
      `Run scripts/dev-db/verify-users.sql against the auth database for this @test.local user, then rerun the scenario. ` +
      `Original error: ${error.message}`,
    );
  }

  return {
    userId: registerResponse.userId,
    email,
    token: authResponse.accessToken,
  };
}

module.exports = {
  registerCourier,
};
