/**
 * Creates (or promotes) an administrator. No credentials are stored in code.
 *
 * Interactive:      npm run create-admin
 * Non-interactive:  ADMIN_NAME="Jane" ADMIN_EMAIL=jane@shop.com ADMIN_PASSWORD='S3cretPass1' npm run create-admin
 */
const readline = require('readline');
const mongoose = require('mongoose');
const config = require('../config/env');
const User = require('../models/User');
const { password: passwordRule, Joi } = require('../validators/common');

const ask = (rl, question, { hidden = false } = {}) =>
  new Promise((resolve) => {
    if (hidden) {
      const originalWrite = rl._writeToOutput;
      rl._writeToOutput = (text) => { if (text.includes(question)) originalWrite.call(rl, text); };
      rl.question(question, (answer) => { rl._writeToOutput = originalWrite; process.stdout.write('\n'); resolve(answer); });
    } else {
      rl.question(question, resolve);
    }
  });

async function run() {
  let { ADMIN_NAME: name, ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;

  if (!name || !email || !password) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    name = name || (await ask(rl, 'Admin name: '));
    email = email || (await ask(rl, 'Admin email: '));
    password = password || (await ask(rl, 'Admin password (min 8 chars, letters + numbers): ', { hidden: true }));
    rl.close();
  }

  const { value, error } = Joi.object({
    name: Joi.string().trim().min(2).max(80).required(),
    email: Joi.string().trim().lowercase().email().required(),
    password: passwordRule.required(),
  }).validate({ name, email, password });
  if (error) throw new Error(error.details[0].message.replace(/"/g, ''));

  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
  const existing = await User.findOne({ email: value.email });
  if (existing) {
    existing.role = 'admin';
    existing.isActive = true;
    existing.password = value.password;
    existing.tokenVersion += 1;
    await existing.save();
    console.log(`Existing account ${value.email} is now an administrator (password updated).`);
  } else {
    await User.create({ name: value.name, email: value.email, password: value.password, role: 'admin' });
    console.log(`Administrator ${value.email} created. Log in at /pages/login.html, then open /pages/admin.html`);
  }
}

run()
  .catch((err) => { console.error('Could not create admin:', err.message); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
