function notFound(_req, res) {
  return res.status(404).json({ error: 'Not found' });
}

module.exports = notFound;
