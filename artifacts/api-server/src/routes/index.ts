import { Router, type IRouter } from "express";
import healthRouter from "./health";
import incomeRouter from "./income";
import expensesRouter from "./expenses";
import analyticsRouter from "./analytics";
import aiRouter from "./ai";

const router: IRouter = Router();

router.use(healthRouter);
router.use(incomeRouter);
router.use(expensesRouter);
router.use(analyticsRouter);
router.use(aiRouter);

export default router;
