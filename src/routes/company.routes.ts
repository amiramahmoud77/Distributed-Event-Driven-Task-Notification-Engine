import { Router } from 'express';
import { protect } from '../middlewares/auth.middleware';
import { createCompany } from '../controllers/company.controller';

const router = Router();

router.use(protect);

router.post('/', createCompany);

export default router;