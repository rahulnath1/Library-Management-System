const path = require('path');
const readline = require('readline');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const bcrypt = require('bcryptjs');
const pool = require('../config/db');

function ask(question) {
  return new Promise((resolve) => {
    const prompt = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    prompt.question(question, (answer) => {
      prompt.close();
      resolve(answer);
    });
  });
}

function askHidden(question) {
  const input = process.stdin;

  if (!input.isTTY || typeof input.setRawMode !== 'function') {
    return Promise.reject(new Error('Run password setup in an interactive terminal.'));
  }

  readline.emitKeypressEvents(input);
  input.setRawMode(true);
  input.resume();
  process.stdout.write(question);

  return new Promise((resolve, reject) => {
    let value = '';

    function cleanup() {
      input.removeListener('keypress', onKeypress);
      input.setRawMode(false);
      input.pause();
      process.stdout.write('\n');
    }

    function onKeypress(character, key) {
      if (key && key.ctrl && key.name === 'c') {
        cleanup();
        reject(new Error('Password setup cancelled.'));
        return;
      }

      if (key && key.name === 'return') {
        cleanup();
        resolve(value);
        return;
      }

      if (key && key.name === 'backspace') {
        if (value.length > 0) {
          value = value.slice(0, -1);
          process.stdout.write('\b \b');
        }
        return;
      }

      if (character && key && !key.ctrl && !key.meta && character >= ' ') {
        value += character;
        process.stdout.write('*');
      }
    }

    input.on('keypress', onKeypress);
  });
}

async function setExistingUserPassword() {
  const email = (await ask('Existing user email: ')).trim();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Enter a valid existing user email.');
  }

  const password = await askHidden('New password (input hidden): ');
  const confirmation = await askHidden('Confirm password (input hidden): ');

  if (password !== confirmation) {
    throw new Error('Passwords do not match.');
  }

  if (Array.from(password).length < 8) {
    throw new Error('Password must contain at least 8 characters.');
  }

  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('Password must not exceed 72 UTF-8 bytes for bcrypt.');
  }

  const [users] = await pool.execute(
    'SELECT user_id FROM users WHERE email = ? LIMIT 1',
    [email]
  );

  if (users.length === 0) {
    throw new Error('No existing user was found with that email.');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const [result] = await pool.execute(
    'UPDATE users SET password_hash = ? WHERE user_id = ?',
    [passwordHash, users[0].user_id]
  );

  if (result.affectedRows !== 1) {
    throw new Error('The existing user password could not be updated.');
  }

  console.log('Password updated for the existing user.');
}

setExistingUserPassword()
  .catch((error) => {
    const safeErrors = new Set([
      'Enter a valid existing user email.',
      'Run password setup in an interactive terminal.',
      'Password setup cancelled.',
      'Passwords do not match.',
      'Password must contain at least 8 characters.',
      'Password must not exceed 72 UTF-8 bytes for bcrypt.',
      'No existing user was found with that email.',
      'The existing user password could not be updated.'
    ]);

    if (safeErrors.has(error.message)) {
      console.error(error.message);
    } else {
      console.error(`Password setup failed (${error.code || 'UNKNOWN_ERROR'}).`);
    }

    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
