import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'dashboard',
    loadComponent: () => import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage)
  },
  {
    path: 'control',
    loadComponent: () => import('./features/control/control.page').then((m) => m.ControlPage)
  },
  {
    path: 'settings',
    loadComponent: () => import('./features/settings/settings.page').then((m) => m.SettingsPage)
  },
  {
    path: 'about',
    loadComponent: () => import('./features/about/about.page').then((m) => m.AboutPage)
  },
  {
    path: 'camera',
    loadComponent: () => import('./features/camera/camera.page').then((m) => m.CameraPage)
  },
  {
    path: 'viewer',
    loadComponent: () => import('./features/viewer/viewer.page').then((m) => m.ViewerPage)
  },
  {
    path: 'terminal',
    loadComponent: () => import('./features/terminal/terminal.page').then((m) => m.TerminalPage)
  },
  {
    path: 'timelapse',
    loadComponent: () => import('./features/timelapse/timelapse.page').then((m) => m.TimelapsePage)
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'dashboard'
  },
  { path: '**', redirectTo: 'dashboard' }
];
