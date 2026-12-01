const { Router } = require('express');
const healthRoutes = require('./healthRoutes');
const renderRoutes = require('./renderRoutes');
const videoRoutes = require('./videoRoutes');

const router = Router();

router.use('/health', healthRoutes);
router.use('/video', videoRoutes);
router.use('/render', renderRoutes);

module.exports = router;
