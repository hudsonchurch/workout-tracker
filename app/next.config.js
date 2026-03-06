/** @type {import('next').NextConfig} */
const path = require('node:path');

module.exports = {
  reactStrictMode: true,
  outputFileTracingRoot: path.join(__dirname),
};
