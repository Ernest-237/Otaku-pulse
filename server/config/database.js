const { Sequelize } = require('sequelize')
if (process.env.NODE_TEST_CONTEXT && !process.env.MYSQL_URL) process.env.MYSQL_URL = 'mysql://127.0.0.1:1/unused'
if (!process.env.MYSQL_URL?.startsWith('mysql://')) throw new Error('MYSQL_URL requis')
// MariaDB exposes JSON aliases as text. Only decode model JSON columns.
const jsonColumns = new Set()
const sequelize = new Sequelize(process.env.MYSQL_URL, {
  dialect: 'mysql', logging: false,
  hooks: {
    afterDefine(model) {
      for (const [name, attr] of Object.entries(model.rawAttributes)) {
        if (attr.type.key === 'JSON') jsonColumns.add(name)
      }
    },
  },
  dialectOptions: {
    socketPath: process.env.MYSQL_SOCKET,
    typeCast(field, next) {
      const value = next()
      if (typeof value === 'string' && jsonColumns.has(field.name.split('.').pop()) &&
          ['BLOB','LONG_BLOB','VAR_STRING'].includes(field.type)) return JSON.parse(value)
      return value
    },
    ...(process.env.MYSQL_PUBLIC_KEY ? {serverPublicKey: require('fs').readFileSync(process.env.MYSQL_PUBLIC_KEY)} : process.env.MYSQL_SSL === 'true' ? { ssl: { rejectUnauthorized: true } } : {}),
  },
  define: { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' },
  pool: { max: 5, min: 0, acquire: 30000, idle: 10000 },
})
module.exports = { sequelize, testConnection: () => sequelize.authenticate() }
