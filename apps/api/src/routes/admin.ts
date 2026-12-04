import { Router } from 'express';
import { requireAdmin, requireUser } from '../lib/security.ts';
import { ExerciseModel, UserModel } from '../models/index.ts';

/** Authorization foundation. Content management arrives in Milestone 4. */
export function adminRoutes() {
  const router = Router();
  router.use(requireUser, requireAdmin);
  router.get('/overview', async (_req, res) => {
    const [users, publishedExercises] = await Promise.all([
      UserModel.countDocuments(),
      ExerciseModel.countDocuments({ status: 'published' }),
    ]);
    res.json({ users, publishedExercises });
  });
  return router;
}
