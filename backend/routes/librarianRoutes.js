const express = require('express');
const adminBooksController = require('../controllers/adminBooksController');
const adminLoansController = require('../controllers/adminLoansController');
const librarianController = require('../controllers/librarianController');
const { authenticateToken, requireLibrarian } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken, requireLibrarian);

router.get('/dashboard-stats', librarianController.getDashboardStats);
router.get('/books', adminBooksController.listBooks);
router.get('/copies/available', librarianController.listAvailableCopies);
router.get('/loan-options', adminLoansController.getLoanOptions);
router.get('/loans', librarianController.listCurrentLoans);
router.post('/loans', adminLoansController.issueLoan);
router.post('/loans/:id/return', adminLoansController.returnLoan);
router.get('/members', librarianController.listMembers);
router.get('/members/:id', librarianController.getMember);

module.exports = router;
