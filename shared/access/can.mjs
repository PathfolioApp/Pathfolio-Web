export function can(account, ...permissions) {
  return Boolean(account && permissions.every(permission => account.permissions?.includes(permission)));
}
