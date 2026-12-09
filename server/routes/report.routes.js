const express = require('express');
const { getSummary, exportCsv } = require('../controllers/report.controller');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);
router.get('/summary', getSummary);
router.get('/export.csv', exportCsv);

module.exports = router;
