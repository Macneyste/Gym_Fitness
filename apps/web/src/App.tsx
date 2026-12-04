import { Navigate, Route, Routes } from 'react-router';
import { AppLayout, PublicLayout } from './components/Layout.tsx';
import { ForgotPassword, Login, Register, ResetPassword } from './pages/Auth.tsx';
import { ExerciseDetail, ExerciseList } from './pages/Exercises.tsx';
import { Meals, RecipePage } from './pages/Meals.tsx';
import { Dashboard, History, ProfilePage, ProgressPage, WorkoutPlan } from './pages/Member.tsx';
import { Onboarding } from './pages/Onboarding.tsx';
import { Landing, NotFound } from './pages/Public.tsx';
import { SessionPage } from './pages/Session.tsx';

export function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Landing />} />
        <Route path="exercises" element={<ExerciseList base="/exercises" />} />
        <Route path="exercises/:id" element={<ExerciseDetail base="/exercises" />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="reset-password" element={<ResetPassword />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="app" element={<AppLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="onboarding" element={<Onboarding />} />
        <Route path="workouts" element={<WorkoutPlan />} />
        <Route path="workouts/plan" element={<WorkoutPlan />} />
        <Route path="workouts/session/:id" element={<SessionPage />} />
        <Route path="workouts/history" element={<History />} />
        <Route path="exercises" element={<ExerciseList base="/app/exercises" />} />
        <Route path="exercises/:id" element={<ExerciseDetail base="/app/exercises" />} />
        <Route path="meals" element={<Meals />} />
        <Route path="meals/recipes/:id" element={<RecipePage />} />
        <Route path="progress" element={<ProgressPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="settings" element={<Navigate to="/app/profile" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
