import {Router} from 'express'
const chatRouter = Router();
import { authmiddle } from '../middlewares/auth.middleware.js'
import { chatController } from '../controllers/chat.controller.js';
chatRouter.post('/', authmiddle, chatController)
export default chatRouter;