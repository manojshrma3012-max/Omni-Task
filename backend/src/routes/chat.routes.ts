import {Router} from 'express'
const chatRouter = Router();
chatRouter.post('/chat', (await import('../controllers/chat.controller.js')).chatController);
export default chatRouter;