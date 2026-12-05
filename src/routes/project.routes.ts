import { Router } from 'express';
import { protect } from '../middlewares/auth.middleware';
import { createProject, listProjects } from '../controllers/project.controller';

const router = Router();

router.use(protect);

router.post('/', createProject);
router.get('/', listProjects);

export default router;