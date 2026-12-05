import { Router } from 'express';
import { protect } from '../middlewares/auth.middleware';
import { createProject, listProjects } from '../controllers/project.controller';
import { createProjectTask, listProjectTasks } from '../controllers/project-task.controller';

const router = Router();

router.use(protect);

router.post('/', createProject);
router.get('/', listProjects);

router.post('/:projectId/tasks', createProjectTask);
router.get('/:projectId/tasks', listProjectTasks);

export default router;