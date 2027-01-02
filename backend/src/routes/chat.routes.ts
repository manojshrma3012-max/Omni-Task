import {Router} from 'express'
const chatRouter = Router();
import { authmiddle } from '../middlewares/auth.middleware.js'
import { AgentChatController, chatController } from '../controllers/chat.controller.js';
chatRouter.post('/', authmiddle, chatController)
chatRouter.post('/agent', authmiddle, AgentChatController)
export default chatRouter;