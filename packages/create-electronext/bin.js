#!/usr/bin/env node
// The command itself needs a recent Node.js even to be read, so this has to say it before.
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 22)) {
  console.error(`create-electronext needs Node.js 22.22.1 or later, and this is ${process.version}.`);
  process.exit(1);
}
void import('./dist/index.js');
