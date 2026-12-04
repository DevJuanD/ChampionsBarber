const { PrismaClient } = require('@prisma/client');
const { normalizarUrlBanco } = require('./database');


const prisma = new PrismaClient(process.env.DATABASE_URL ? { datasources: { db: { url: normalizarUrlBanco(process.env.DATABASE_URL) } } } : {});

module.exports = prisma;
