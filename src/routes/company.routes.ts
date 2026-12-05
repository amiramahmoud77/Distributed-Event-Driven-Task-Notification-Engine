import { Router } from 'express';
import { protect } from '../middlewares/auth.middleware';
import { createCompany, getMyCompany } from '../controllers/company.controller';

const router = Router();

router.use(protect);

router.post('/', createCompany);
router.get('/me', getMyCompany);

export default router;