const { AsyncLocalStorage } = require('node:async_hooks');
const context = new AsyncLocalStorage();

function active(id) {
  const draft = context.getStore();
  return draft?.student.id === id ? draft : null;
}

module.exports = { context, active };
