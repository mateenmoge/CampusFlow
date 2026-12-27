import type { IconName } from '../components/ui/Icon'

export interface NavItem {
  to: string
  label: string
  icon: IconName
  end?: boolean
}
export interface NavGroup {
  title: string
  items: NavItem[]
}

export function navForRole(role: string): NavGroup[] {
  const student: NavGroup = {
    title: 'Student',
    items: [
      { to: '/dashboard', label: 'Overview', icon: 'home', end: true },
      { to: '/explore', label: 'Discover Events', icon: 'compass' },
      { to: '/my-registrations', label: 'My Registrations', icon: 'clipboard' },
      { to: '/my-tickets', label: 'My Tickets', icon: 'ticket' },
      { to: '/notifications', label: 'Notifications', icon: 'bell' },
    ],
  }

  const organizer: NavGroup = {
    title: 'Organizer',
    items: [
      { to: '/organizer', label: 'Overview', icon: 'activity', end: true },
      { to: '/organizer/events', label: 'My Events', icon: 'calendar' },
      { to: '/organizer/create', label: 'Create Event', icon: 'plus' },
      { to: '/organizer/announcements', label: 'Announcements', icon: 'megaphone' },
      { to: '/organizer/scanner', label: 'QR Scanner', icon: 'scan' },
    ],
  }

  const admin: NavGroup = {
    title: 'Administration',
    items: [
      { to: '/admin', label: 'Overview', icon: 'shield', end: true },
      { to: '/admin/users', label: 'Users', icon: 'users' },
      { to: '/admin/organizers', label: 'Organizers', icon: 'megaphone' },
      { to: '/admin/events', label: 'Events', icon: 'calendar' },
      { to: '/admin/audit', label: 'Audit Logs', icon: 'clipboard' },
    ],
  }

  const account: NavGroup = {
    title: 'Account',
    items: [
      { to: '/profile', label: 'Profile', icon: 'user' },
      { to: '/security', label: 'Security', icon: 'lock' },
    ],
  }

  const groups: NavGroup[] = [student]
  if (role === 'organizer' || role === 'admin') groups.push(organizer)
  if (role === 'admin') groups.push(admin)
  groups.push(account)

  // Organizers/admins lose the redundant student "Overview" first item? No — keep it:
  // every role still needs discovery, tickets and notifications.
  return groups
}
