import express from 'express';
import { getGraphTopology, calculateShortestPath } from '../controllers/graphController.js';

const router = express.Router();

router.get('/topology', getGraphTopology);
router.get('/shortest-path', calculateShortestPath);
router.post('/shortest-path', calculateShortestPath);

export default router;

