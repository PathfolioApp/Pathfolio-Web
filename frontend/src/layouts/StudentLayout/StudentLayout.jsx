import { AnnouncementsContext, useAnnouncementsFeed } from '../../modules/student/announcements/Announcements';
import React from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { LayoutDashboard, User, BookOpen, Briefcase, FileText, Settings, Bell, GraduationCap, Building2, ShieldCheck } from 'lucide-react';
import { PortalShell } from '../PortalShell';
import { can, isAdmin, isRecruiter } from '../../app/config/roles';
import { useAuth } from '../../app/providers/AuthProvider';
import { TabFade } from '../../components/ui/TabFade';

/**
 * StudentLayout, navigation and chrome for the student portal.
 * Used as a layout route; matched pages render through <Outlet />.
 * Recruiters and admins can also reach the student workspace; they get the
 * portal switcher so they can move between workspaces.
 */
export function StudentLayout() {
  const { student } = useAuth();
  const location = useLocation();

  const feed = useAnnouncementsFeed(can(student, 'announcement.view'));
  const unread = feed.data?.unreadCount;
  const navItems = [
    [LayoutDashboard, 'Dashboard', '/dashboard'],
    [User, 'My Profile', '/profile', 'profile.view'],
    [BookOpen, 'Story', '/story', 'story.view'],
    [Briefcase, 'Placement Portal', '/placement', 'opportunity.view'],
    [FileText, 'Resumes', '/resume', 'resume.view'],
    [Bell, unread ? `Announcements (${unread})` : 'Announcements', '/announcements', 'announcement.view'],
    [Settings, 'Settings', '/settings', 'account.manage']
  ].filter(item => !item[3] || can(student, item[3]));

  return (
    <AnnouncementsContext.Provider value={feed}><PortalShell navItems={navItems} portalLinks={<PortalSwitcher student={student} />}>
      <TabFade tabKey={location.pathname}>
        <Outlet />
      </TabFade>
    </PortalShell></AnnouncementsContext.Provider>
  );
}

function PortalSwitcher({ student }) {
  const navigate = useNavigate();
  const location = useLocation();

  const go = path => {
    navigate(path);
  };

  const showSwitcher = isRecruiter(student) || isAdmin(student);
  const inRecruiter = location.pathname.startsWith('/recruiter');
  const inAdmin = location.pathname.startsWith('/admin');

  return showSwitcher ? (
    <div className="pf-portal-links" aria-label="Portal access">
      <span>Portals</span>
      <div className="pf-portal-links__nav">
        <button type="button" onClick={() => go('/dashboard')} className={!inRecruiter && !inAdmin ? 'active' : ''}>
          <GraduationCap size={13} /> Student
        </button>
        {isRecruiter(student) && <button type="button" onClick={() => go('/recruiter')} className={inRecruiter ? 'active' : ''}>
          <Building2 size={13} /> Recruiter
        </button>}
        {isAdmin(student) && (
          <button type="button" onClick={() => go('/admin')} className={inAdmin ? 'active' : ''}>
            <ShieldCheck size={13} /> Admin
          </button>
        )}
      </div>
    </div>
  ) : null;
}
