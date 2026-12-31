function requirePermission(...required) {
  return (req, res, next) => {
    if (!required.length) return res.status(403).json({ success: false, message: 'Permission required.' });
    const permissions = req.keyPermissions || req.student?.permissions;
    if (Array.isArray(permissions) && required.every(permission => permissions.includes(permission))) return next();
    return res.status(403).json({ success: false, message: 'Permission required.' });
  };
}

function requirePortal(portal) {
  return (req, res, next) => {
    if (req.student?.isAdmin || req.student?.role?.portal === portal) return next();
    return res.status(403).json({ success: false, message: 'Portal access required.' });
  };
}

module.exports = { requirePermission, requirePortal };
