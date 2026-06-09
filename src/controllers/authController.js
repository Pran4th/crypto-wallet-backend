const authService = require('../services/authService');

async function register(req, res) {
  const user = await authService.register(req.body.email, req.body.password);
  return res.status(201).json({ user });
}

async function login(req, res) {
  const token = await authService.login(req.body.email, req.body.password);
  return res.status(200).json({ token });
}

module.exports = {
  register,
  login
};
