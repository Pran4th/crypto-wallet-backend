const app = require('./app');
const env = require('./config/env');

app.listen(env.port, () => {
  console.log(`Crypto wallet API listening on port ${env.port}`);
});
