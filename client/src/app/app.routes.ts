import { Routes } from '@angular/router';
import { authGuard, ownerGuard, staffGuard } from './core/auth';
import { BookPage } from './pages/book';
import { CheckinPage } from './pages/checkin';
import { LoginPage } from './pages/login';
import { MorePage, NotesPage, PackagesPage, SettingsPage } from './pages/more';
import { PageEditPage } from './pages/page-edit';
import { PassPage } from './pages/pass';
import { PayPage } from './pages/pay';
import { RoomsPage, StudentPage, StudentsPage } from './pages/people';
import { PublicPage } from './pages/public';
import { SchedulePage } from './pages/schedule';
import { MonthPage } from './pages/month';
import { DtvApplyPage, DtvDetailPage, DtvListPage, DtvStatusPage } from './pages/dtv';
import { TodayPage } from './pages/today';
import { TrainersPage } from './pages/trainers';
import { Shell } from './shell';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'g/muay-thai-gym' },
  { path: 'g/:slug', component: PublicPage },
  { path: 'g/:slug/dtv', component: DtvApplyPage },
  { path: 'g/:slug/dtv/:token', component: DtvStatusPage },
  { path: 'g/:slug/pass/:token', component: PassPage },
  { path: 'login', component: LoginPage },
  {
    path: 'app',
    component: Shell,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'today' },
      { path: 'today', component: TodayPage, canActivate: [staffGuard] },
      { path: 'month', component: MonthPage, canActivate: [ownerGuard] },
      { path: 'dtv', component: DtvListPage, canActivate: [ownerGuard] },
      { path: 'dtv/:id', component: DtvDetailPage, canActivate: [ownerGuard] },
      { path: 'checkin', component: CheckinPage, canActivate: [staffGuard] },
      { path: 'schedule', component: SchedulePage, canActivate: [staffGuard] },
      { path: 'more', component: MorePage, canActivate: [staffGuard] },
      { path: 'students', component: StudentsPage, canActivate: [staffGuard] },
      { path: 'students/:id', component: StudentPage, canActivate: [staffGuard] },
      { path: 'trainers', component: TrainersPage, canActivate: [staffGuard] },
      { path: 'rooms', component: RoomsPage, canActivate: [staffGuard] },
      { path: 'packages', component: PackagesPage, canActivate: [staffGuard] },
      { path: 'settings', component: SettingsPage, canActivate: [ownerGuard] },
      { path: 'page', component: PageEditPage, canActivate: [ownerGuard] },
      { path: 'pay/:id', component: PayPage, canActivate: [staffGuard] },
      { path: 'me', component: PassPage },
      { path: 'book', component: BookPage },
      { path: 'notifications', component: NotesPage },
    ],
  },
  { path: '**', redirectTo: 'g/muay-thai-gym' },
];
