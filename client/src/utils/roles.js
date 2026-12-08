export const ROLE_HOME = Object.freeze({
  dean: '/dean/dashboard',
  hod: '/hod/dashboard',
  admin: '/admin/dashboard',
  student: '/student/dashboard',
})

export const ROLE_LABEL = Object.freeze({
  dean: 'Dean',
  hod: 'HOD',
  admin: 'Admin & Staff',
  student: 'Student',
})

export function protectedRouteRedirect(user, requiredRole) {
  if (!user) return '/login'
  if (user.role === requiredRole) return null
  return ROLE_HOME[user.role] || '/login'
}
