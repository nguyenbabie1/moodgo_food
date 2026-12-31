const preloaded = new Set<string>();

const ROUTE_LOADERS: Record<string, () => Promise<unknown>> = {
  '/explore': () => import('../features/explore/ExploreMapPage'),
  '/places': () => import('../features/places/PlaceDetailPage'),
  '/day-planner': () => import('../features/dayplan/DayPlannerPage'),
  '/plans': () => import('../features/dayplan/SharedPlanPage'),
  '/admin': () => import('../features/admin/AdminPlacesPage'),
  '/profile': () => import('../features/profile/ProfilePage'),
  '/login': () => import('../features/auth/LoginPage'),
  '/register': () => import('../features/auth/RegisterPage'),
};

export function preloadRoute(path: string): void {
  const key = path.startsWith('/places')
    ? '/places'
    : path.startsWith('/plans')
      ? '/plans'
      : path;

  const loader = ROUTE_LOADERS[key];
  if (!loader || preloaded.has(key)) {
    return;
  }
  preloaded.add(key);
  loader().catch(() => {
    preloaded.delete(key);
  });
}
