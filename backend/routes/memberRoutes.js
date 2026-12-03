const express = require('express');
const adminBooksController = require('../controllers/adminBooksController');
const librarianController = require('../controllers/librarianController');
const memberController = require('../controllers/memberController');
const { authenticateToken, requireMember } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken, requireMember);

router.get('/dashboard-stats', memberController.getDashboardStats);
router.get('/books', adminBooksController.listBooks);
router.get('/copies/available', librarianController.listAvailableCopies);
router.post('/reservations', memberController.createReservation);
router.get('/reservations', memberController.listReservations);
router.get('/loans', memberController.listLoans);
router.get('/fines', memberController.listFines);

module.exports = router;
