import { lazy } from 'react';

// Signed-in pages (UI fix wave 6). Each one is its own file in the build and loads the first time
// someone opens it, so shoppers and visitors on public pages do not download the whole console.
// Keep these out of pages/index.ts: a static import there would pull them back into the main file.

export const DashboardPage = lazy(() => import('../features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })));
export const BatchesPage = lazy(() => import('../features/batches/BatchesPage').then((m) => ({ default: m.BatchesPage })));
export const BatchDetailPage = lazy(() => import('../features/batches/BatchDetailPage').then((m) => ({ default: m.BatchDetailPage })));
export const ArchivedBatchesPage = lazy(() =>
  import('../features/batches/ArchivedBatchesPage').then((m) => ({ default: m.ArchivedBatchesPage }))
);
export const ProductsPage = lazy(() => import('../features/products/ProductsPage').then((m) => ({ default: m.ProductsPage })));
export const FefoPage = lazy(() => import('../features/fefo/FefoPage').then((m) => ({ default: m.FefoPage })));
export const InspectionsPage = lazy(() => import('../features/inspections/InspectionsPage').then((m) => ({ default: m.InspectionsPage })));
export const ProfilePage = lazy(() => import('../features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })));
export const ImportPage = lazy(() => import('../features/import/ImportPage').then((m) => ({ default: m.ImportPage })));
export const TeamPage = lazy(() => import('../features/team/TeamPage').then((m) => ({ default: m.TeamPage })));
export const SettingsPage = lazy(() => import('../features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })));
export const NotificationsPage = lazy(() =>
  import('../features/notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
export const RecallsPage = lazy(() => import('../features/recalls/RecallsPage').then((m) => ({ default: m.RecallsPage })));
export const RecallDetailPage = lazy(() => import('../features/recalls/RecallDetailPage').then((m) => ({ default: m.RecallDetailPage })));
export const ActivityLogPage = lazy(() => import('../features/activity/ActivityLogPage').then((m) => ({ default: m.ActivityLogPage })));
export const MessagesPage = lazy(() => import('../features/messages/MessagesPage').then((m) => ({ default: m.MessagesPage })));
