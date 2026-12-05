import { Router } from 'express';
import { protect } from '../middlewares/auth.middleware';
import { createProject } from '../controllers/project.controller';

const router = Router();

router.use(protect);

router.post('/', createProject);

export default router;