import { Router } from 'express';
import { protect } from '../middlewares/auth.middleware';
import { addMember, createCompany, getMyCompany } from '../controllers/company.controller';

const router = Router();

router.use(protect);

router.post('/', createCompany);
router.get('/me', getMyCompany);
router.post('/me/members', addMember);

export default router;