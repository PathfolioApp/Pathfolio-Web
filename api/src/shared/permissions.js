function requirePermission(...required) {
  return (req, res, next) => {
    const permissions = req.keyPermissions || req.student?.permissions;
    if (required.every(permission => permissions?.includes(permission))) return next();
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
