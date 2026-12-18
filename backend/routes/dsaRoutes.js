import express from 'express';
import { searchAndSortTrips } from '../controllers/tripSearchController.js';
import { runDsaDemonstration } from '../controllers/dsaDemoController.js';

const router = express.Router();

router.post('/search-sort', searchAndSortTrips);
router.get('/demonstrate', runDsaDemonstration);

export default router;

